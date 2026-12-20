[Setup]
AppId={{8F3A2B1C-4D5E-6F70-8A9B-0C1D2E3F4A5B}
AppName=祎路繁花
AppVersion=1.0.0
AppPublisher=祎路繁花
DefaultDirName={autopf}\YiluFanhua
DefaultGroupName=祎路繁花
DisableProgramGroupPage=yes
OutputDir=D:\QQ小鲸娘2
OutputBaseFilename=祎路繁花-安装程序
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayName=祎路繁花

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加任务:"; Flags: checkedonce

[Files]
Source: "publish\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\祎路繁花"; Filename: "{app}\YiluFanhua.exe"
Name: "{group}\卸载祎路繁花"; Filename: "{uninstallexe}"
Name: "{autodesktop}\祎路繁花"; Filename: "{app}\YiluFanhua.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\YiluFanhua.exe"; Description: "立即启动祎路繁花"; Flags: nowait postinstall skipifsilent
