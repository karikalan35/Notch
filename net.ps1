# Islet network helper: Wi-Fi networks and Bluetooth devices for the Controls tab.
# Commands on stdin: wifiscan | wifidisc | wificonn <base64 json: ssid, pass, auth> | btscan | btnearby | btconn <ADDR> | btdisc <ADDR> | btpair <ADDR>
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
function Say($t) { [Console]::Out.WriteLine($t); [Console]::Out.Flush() }
function Msg($t) { Say ('netmsg ' + (ConvertTo-Json -InputObject ([string]$t) -Compress)) }

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, $type) {
  $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  [void]$t.Wait(-1)
  $t.Result
}

# ---------- Wi-Fi (uses netsh, English Windows) ----------
function Get-Profiles {
  $names = @()
  foreach ($l in @(netsh wlan show profiles)) { if ($l -match '(All User Profile|User Profile)\s*:\s*(.+?)\s*$') { $names += $Matches[2] } }
  return $names
}
function Get-WifiList {
  $cur = ''
  $ifc = (netsh wlan show interfaces | Out-String)
  if ($ifc -match '(?m)^\s*State\s*:\s*connected') { if ($ifc -match '(?m)^\s*SSID\s*:\s*(.+?)\s*$') { $cur = $Matches[1] } }
  $saved = Get-Profiles
  $txt = (netsh wlan show networks mode=bssid | Out-String)
  $nets = @{}
  $ssid = $null
  foreach ($l in ($txt -split "`r?`n")) {
    if ($l -match '^SSID\s+\d+\s*:\s*(.*)$') {
      $ssid = $Matches[1].Trim()
      if ($ssid -and -not $nets.ContainsKey($ssid)) { $nets[$ssid] = @{ ssid = $ssid; signal = 0; secured = $true; auth = '' } }
      if (-not $ssid) { $ssid = $null }
    }
    elseif ($ssid -and $l -match '^\s*Authentication\s*:\s*(.+)$') { $a = $Matches[1].Trim(); $nets[$ssid].auth = $a; $nets[$ssid].secured = ($a -ne 'Open') }
    elseif ($ssid -and $l -match '^\s*Signal\s*:\s*(\d+)%') { $v = [int]$Matches[1]; if ($v -gt $nets[$ssid].signal) { $nets[$ssid].signal = $v } }
  }
  if ($cur -and -not $nets.ContainsKey($cur)) { $nets[$cur] = @{ ssid = $cur; signal = 0; secured = $true; auth = '' } }
  $list = @()
  foreach ($k in $nets.Keys) {
    $n = $nets[$k]
    $list += [ordered]@{ ssid = $n.ssid; signal = $n.signal; secured = [bool]$n.secured; auth = $n.auth; saved = [bool]($saved -contains $n.ssid); connected = [bool]($n.ssid -eq $cur) }
  }
  $list = @($list | Sort-Object @{ Expression = { -[int]$_.connected } }, @{ Expression = { -[int]$_.signal } })
  Say ('wifilist ' + (ConvertTo-Json -InputObject $list -Compress))
}
function Connect-Wifi($ssid, $pass, $auth) {
  if (-not ((Get-Profiles) -contains $ssid)) {
    $e = [Security.SecurityElement]::Escape($ssid)
    if ($pass) {
      $am = if ($auth -match 'WPA3' -and $auth -notmatch 'WPA2') { 'WPA3SAE' } else { 'WPA2PSK' }
      $k = [Security.SecurityElement]::Escape($pass)
      $xml = "<?xml version=`"1.0`"?><WLANProfile xmlns=`"http://www.microsoft.com/networking/WLAN/profile/v1`"><name>$e</name><SSIDConfig><SSID><name>$e</name></SSID></SSIDConfig><connectionType>ESS</connectionType><connectionMode>auto</connectionMode><MSM><security><authEncryption><authentication>$am</authentication><encryption>AES</encryption><useOneX>false</useOneX></authEncryption><sharedKey><keyType>passphrase</keyType><protected>false</protected><keyMaterial>$k</keyMaterial></sharedKey></security></MSM></WLANProfile>"
    } else {
      $xml = "<?xml version=`"1.0`"?><WLANProfile xmlns=`"http://www.microsoft.com/networking/WLAN/profile/v1`"><name>$e</name><SSIDConfig><SSID><name>$e</name></SSID></SSIDConfig><connectionType>ESS</connectionType><connectionMode>auto</connectionMode><MSM><security><authEncryption><authentication>open</authentication><encryption>none</encryption><useOneX>false</useOneX></authEncryption></security></MSM></WLANProfile>"
    }
    $f = Join-Path $env:TEMP ('islet-wifi-' + [guid]::NewGuid().ToString('N') + '.xml')
    [IO.File]::WriteAllText($f, $xml, (New-Object Text.UTF8Encoding($false)))
    try { [void](netsh wlan add profile filename="$f") } finally { Remove-Item $f -Force -ErrorAction SilentlyContinue }
  }
  [void](netsh wlan connect name="$ssid")
}

# ---------- Bluetooth (the classic Windows Bluetooth API: list, connect, disconnect, find and pair devices) ----------
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class Bt {
  [StructLayout(LayoutKind.Sequential)] struct SYSTEMTIME { public ushort wYear, wMonth, wDayOfWeek, wDay, wHour, wMinute, wSecond, wMilliseconds; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct DEVICE_INFO {
    public int dwSize; public ulong Address; public uint ulClassofDevice; public int fConnected; public int fRemembered; public int fAuthenticated;
    public SYSTEMTIME stLastSeen; public SYSTEMTIME stLastUsed;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 248)] public string szName;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct SEARCH_PARAMS { public int dwSize; public int fReturnAuthenticated; public int fReturnRemembered; public int fReturnUnknown; public int fReturnConnected; public int fIssueInquiry; public byte cTimeoutMultiplier; public IntPtr hRadio; }
  [StructLayout(LayoutKind.Sequential)] struct FIND_RADIO { public int dwSize; }

  [DllImport("bthprops.cpl", SetLastError = true)] static extern IntPtr BluetoothFindFirstRadio(ref FIND_RADIO p, out IntPtr h);
  [DllImport("bthprops.cpl")] static extern bool BluetoothFindRadioClose(IntPtr h);
  [DllImport("bthprops.cpl", SetLastError = true)] static extern IntPtr BluetoothFindFirstDevice(ref SEARCH_PARAMS p, ref DEVICE_INFO d);
  [DllImport("bthprops.cpl")] static extern bool BluetoothFindNextDevice(IntPtr h, ref DEVICE_INFO d);
  [DllImport("bthprops.cpl")] static extern bool BluetoothFindDeviceClose(IntPtr h);
  [DllImport("bthprops.cpl")] static extern int BluetoothGetDeviceInfo(IntPtr r, ref DEVICE_INFO d);
  [DllImport("bthprops.cpl")] static extern int BluetoothSetServiceState(IntPtr r, ref DEVICE_INFO d, ref Guid g, int flags);
  [DllImport("bthprops.cpl")] static extern int BluetoothAuthenticateDeviceEx(IntPtr hwnd, IntPtr r, ref DEVICE_INFO d, IntPtr oob, int requirement);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);

  // audio sink, hands-free, headset, keyboard/mouse (HID): turning these off and on again makes Windows drop and re-make the connection
  static readonly Guid[] SVC = {
    new Guid("0000110b-0000-1000-8000-00805f9b34fb"), new Guid("0000111e-0000-1000-8000-00805f9b34fb"),
    new Guid("00001108-0000-1000-8000-00805f9b34fb"), new Guid("00001124-0000-1000-8000-00805f9b34fb") };

  static bool OpenRadio(out IntPtr radio) {
    FIND_RADIO fr = new FIND_RADIO(); fr.dwSize = Marshal.SizeOf(typeof(FIND_RADIO));
    IntPtr hf = BluetoothFindFirstRadio(ref fr, out radio);
    if (hf == IntPtr.Zero) return false;
    BluetoothFindRadioClose(hf); return true;
  }
  static DEVICE_INFO NewInfo() { DEVICE_INFO d = new DEVICE_INFO(); d.dwSize = Marshal.SizeOf(typeof(DEVICE_INFO)); return d; }
  static List<DEVICE_INFO> Search(IntPtr radio, bool inquiry) {
    List<DEVICE_INFO> list = new List<DEVICE_INFO>();
    SEARCH_PARAMS sp = new SEARCH_PARAMS();
    sp.dwSize = Marshal.SizeOf(typeof(SEARCH_PARAMS)); sp.fReturnAuthenticated = 1; sp.fReturnRemembered = 1; sp.fReturnConnected = 1;
    sp.fReturnUnknown = inquiry ? 1 : 0; sp.fIssueInquiry = inquiry ? 1 : 0; sp.cTimeoutMultiplier = 6; sp.hRadio = radio;
    DEVICE_INFO di = NewInfo();
    IntPtr h = BluetoothFindFirstDevice(ref sp, ref di);
    if (h == IntPtr.Zero) return list;
    do { list.Add(di); di = NewInfo(); } while (BluetoothFindNextDevice(h, ref di));
    BluetoothFindDeviceClose(h);
    return list;
  }
  // one line per device: ADDRESS|name|connected|remembered|authenticated|classOfDevice
  public static string List(bool inquiry) {
    IntPtr r; if (!OpenRadio(out r)) return "ERR:noradio";
    try {
      StringBuilder sb = new StringBuilder();
      foreach (DEVICE_INFO d in Search(r, inquiry)) sb.AppendLine(d.Address.ToString("X12") + "|" + d.szName + "|" + d.fConnected + "|" + d.fRemembered + "|" + d.fAuthenticated + "|" + d.ulClassofDevice);
      return sb.ToString();
    } finally { CloseHandle(r); }
  }
  static bool Lookup(IntPtr r, string hex, out DEVICE_INFO d) {
    d = NewInfo(); d.Address = Convert.ToUInt64(hex, 16);
    return BluetoothGetDeviceInfo(r, ref d) == 0;
  }
  public static string Connect(string hex) {
    IntPtr r; if (!OpenRadio(out r)) return "ERR:noradio";
    try {
      DEVICE_INFO d; if (!Lookup(r, hex, out d)) return "ERR:unknown";
      foreach (Guid g in SVC) { Guid gg = g; BluetoothSetServiceState(r, ref d, ref gg, 0); }
      Thread.Sleep(400);
      int ok = 0;
      foreach (Guid g in SVC) { Guid gg = g; if (BluetoothSetServiceState(r, ref d, ref gg, 1) == 0) ok++; }
      return ok > 0 ? "OK" : "ERR:noservice";
    } finally { CloseHandle(r); }
  }
  public static string Disconnect(string hex) {
    IntPtr r; if (!OpenRadio(out r)) return "ERR:noradio";
    try {
      DEVICE_INFO d; if (!Lookup(r, hex, out d)) return "ERR:unknown";
      foreach (Guid g in SVC) { Guid gg = g; BluetoothSetServiceState(r, ref d, ref gg, 0); }
      return "OK";
    } finally { CloseHandle(r); }
  }
  public static string Pair(string hex) {
    IntPtr r; if (!OpenRadio(out r)) return "ERR:noradio";
    try {
      DEVICE_INFO d; if (!Lookup(r, hex, out d)) return "ERR:unknown";
      int rc = BluetoothAuthenticateDeviceEx(IntPtr.Zero, r, ref d, IntPtr.Zero, 2);
      return rc == 0 ? "OK" : "ERR:pair" + rc;
    } finally { CloseHandle(r); }
  }
}
"@

function Get-BtDevices([bool]$inquiry) {
  $raw = [Bt]::List($inquiry)
  if ($raw -like 'ERR:*') { throw 'noradio' }
  $out = @()
  foreach ($line in ($raw -split "`r?`n")) {
    if (-not $line) { continue }
    $p = $line.Split('|')
    $name = $p[1]; if (-not $name) { $name = 'Unknown device' }
    $out += [ordered]@{ addr = $p[0]; name = $name; connected = ($p[2] -ne '0'); paired = (($p[3] -ne '0') -or ($p[4] -ne '0')) }
  }
  return $out
}
function Send-BtPaired {
  $l = @(Get-BtDevices $false | Where-Object { $_.paired } | Sort-Object @{ Expression = { -[int]$_.connected } }, name)
  Say ('btlist ' + (ConvertTo-Json -InputObject $l -Compress))
}
function Send-BtNearby {
  $l = @(Get-BtDevices $true | Where-Object { -not $_.paired } | Sort-Object name)
  Say ('btnearby ' + (ConvertTo-Json -InputObject $l -Compress))
}
function Bt-Name($addr) { $m = Get-BtDevices $false | Where-Object { $_.addr -eq $addr } | Select-Object -First 1; if ($m) { return $m.name } else { return 'the device' } }
function Bt-Result($r, $okText) {
  if ($r -eq 'OK') { Msg $okText }
  elseif ($r -like 'ERR:noradio') { Msg 'Bluetooth is off or not available on this PC' }
  elseif ($r -like 'ERR:unknown') { Msg 'Windows does not know that device any more. Refresh the list.' }
  elseif ($r -like 'ERR:noservice') { Msg 'That device would not connect. Make sure it is on and in range.' }
  else { Msg ('Could not finish (' + $r + ')') }
}

while (($line = [Console]::In.ReadLine()) -ne $null) {
  $p = $line.Trim().Split(' ')
  try {
    switch ($p[0]) {
      'wifiscan' { try { Get-WifiList } catch { Say 'wifilist []'; Msg 'Wi-Fi is off or not available on this PC' } }
      'wifidisc' { [void](netsh wlan disconnect); Start-Sleep -Milliseconds 800; Get-WifiList }
      'wificonn' {
        $j = ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p[1])))
        Msg ('Connecting to ' + $j.ssid + '...')
        Connect-Wifi $j.ssid $j.pass $j.auth
        Start-Sleep -Seconds 4
        Get-WifiList
        Msg ''
      }
      'btscan' { try { Send-BtPaired } catch { Say 'btlist []'; Msg 'Bluetooth is off or not available on this PC' } }
      'btnearby' { try { Msg 'Looking for nearby devices...'; Send-BtNearby; Msg '' } catch { Say 'btnearby []'; Msg 'Bluetooth is off or not available on this PC' } }
      'btconn' { $n = Bt-Name $p[1]; Msg ('Connecting to ' + $n + '...'); $r = [Bt]::Connect($p[1]); Start-Sleep -Seconds 2; Send-BtPaired; Bt-Result $r ('Connected to ' + $n) }
      'btdisc' { $n = Bt-Name $p[1]; $r = [Bt]::Disconnect($p[1]); Start-Sleep -Seconds 1; Send-BtPaired; Bt-Result $r ('Disconnected from ' + $n) }
      'btpair' { Msg 'Pairing... Windows may ask you to confirm.'; $r = [Bt]::Pair($p[1]); if ($r -eq 'OK') { $c = [Bt]::Connect($p[1]); Start-Sleep -Seconds 2 }; Send-BtPaired; Bt-Result $r 'Paired. If it is not connected yet, press Connect.' }
    }
  } catch { Msg ('Something went wrong: ' + $_.Exception.Message) }
}
