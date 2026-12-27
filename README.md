# PF Fácil · 巴西 PF 预约提醒 / Brazil PF appointment alerts

[中文](#中文) · [English](#english) · [版本说明 / Release notes](https://github.com/noralusa5-blip/pf-facil/releases/tag/v0.2.0)

想把巴西联邦警察（PF）的预约往前挪？选好能去的日期，PF Fácil 会在有号时提醒你。第一次预约也能用。

Looking for an earlier appointment with Brazil’s Federal Police (PF)? Choose the dates that work for you and get an alert when one opens up. You can also use PF Fácil for a first appointment.

| 下载 / Download · 0.2.0 | 怎么选 / Which edition? |
| --- | --- |
| **[仅提醒版 / Alerts only](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.2.0/PF-Facil-Alerts-0.2.0.zip)** | **推荐。** 插件只查日期，你自己选时间、确认预约。<br>**Recommended.** Get an alert, then choose a time and confirm on the PF website yourself. |
| **[完整版 / Full edition](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.2.0/PF-Facil-0.2.0.zip)** | 可辅助选时，也可授权自动确认一次。<br>Includes assisted time selection and optional, one-time automatic confirmation. |

## 中文

这是非官方开源插件，适用于电脑上的 Chrome 和 Edge。0.2.0 预览版可以识别巴西各地使用同一套葡语 PF Agenda Web 日历的网点和业务。一次监控一个网点的一项业务，页面布局不同可能无法识别。

**实测情况**　圣保罗已有用户收到提醒后，自己在官网约到了更早的号。其他地区的兼容性和全自动预约只做过离线模拟测试。

### 第一次怎么用

1. 选上面一个 ZIP 下载、解压，保留解压后的文件夹。升级前先停止旧任务，核对预约状态，再停用旧版。一次只开一个版本。
2. 打开 `chrome://extensions` 或 `edge://extensions`，开启「开发者模式」，点「加载已解压的扩展程序」，选择含有 `manifest.json` 的文件夹。
3. 进入 [PF 预约官网](https://servicos.pf.gov.br/agenda-web/acessar) 或自己的申请入口，登录并完成验证。选好业务和网点，看到葡语日历就停，先别点日期。
4. 打开插件，右上角可选中文。核对网点、业务、预约类型和网点时区。官网没显示名称时，插件会显示编号。选好日期范围和星期，勾选核对框，点「开始监控」。
5. 保持电脑唤醒，别关浏览器和日历页。插件会立即检查，之后约每 15 分钟检查一次，跨月会轮流看。收到提醒后及时回官网选时间，号源随时可能变化。

**改约后想继续找更早的号？** 假设原来约在 1 月 15 日，后来改到了 1 月 10 日。先在官网确认新预约，再回到改约日历，把「原预约日期」或「现有预约日期」填成 1 月 10 日。插件会把最晚日期限制在 1 月 9 日或更早。核对后重新勾选并启动。插件不会自行连续改约。

**完整版注意事项**　「辅助选时」可能临时占号，最后由你确认。「自动约号」是实验功能，每次授权最多自动确认一次，改约可能替换原预约。时段照官网显示填写。如果需要补填网点或业务名称，请复制官网葡语全称，不确定就选「仅提醒」。确认页信息不符时插件会停下，此时可能已经临时占号。请先核对官网记录和凭证，再解除锁定。

[仅提醒版图文说明](docs/仅提醒版使用说明.md) · [完整版使用说明](使用说明.md) · [测试记录](VERIFICATION.md)

### 隐私与手机提醒

插件在浏览器里运行，设置、网点和业务信息、日期及任务状态保存在当前浏览器。电脑通知可能显示网点编号和日期。请勿在插件里填写姓名、证件号、密码或申请号。

手机提醒可选，请先测试手机能否收到。测试或推送时，ntfy 会收到频道名，Bark 会收到设备密钥，取决于你选择的服务。手机消息不含具体预约日期或申请资料。Bark 密钥在浏览器中未另行加密。知道公开频道名的人可以收发消息，请勿分享频道名、二维码、密钥或带参数的官网链接。

## English

PF Fácil is an independent, open-source extension for Chrome and Edge on desktop. Version 0.2.0 works with compatible PF Agenda Web calendars across Brazil. It follows one office and service at a time. The PF calendar must be in Portuguese. Other page layouts may not work.

**What has been tested?** A user in São Paulo reported booking a much earlier appointment manually after receiving an alert. Support for other regions and automatic booking have only been tested in offline simulations.

### Get started

1. Download one ZIP above, extract it and keep the folder. If you are upgrading, stop the old task, check any pending reservation and disable the old extension. Use one edition at a time.
2. Open `chrome://extensions` or `edge://extensions`. Turn on **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Open the [PF appointment portal](https://servicos.pf.gov.br/agenda-web/acessar) or follow the link in your application. Sign in and complete verification yourself. Select the service and office, then leave the calendar open without choosing a date.
4. Open the extension and choose **EN** at the top right. Check the office, service, booking type and office time zone. If the calendar omits a name, the extension shows its numeric ID. Choose your date range and weekdays, tick the box and click **Start watching**.
5. Keep the calendar tab open and your computer awake. The extension checks immediately and then about every 15 minutes. For longer date ranges, it checks different months in turn. When an alert arrives, check the portal promptly. Available times can change.

**Want to move your appointment up again?** If you move from January 15 to January 10, verify your new booking on the PF website. Return to the rescheduling calendar, enter January 10 as your current appointment date and check the date range. The latest date will be January 9 or earlier. Tick the box again and restart monitoring. Each automatic booking requires fresh approval.

### Full edition

- **Alert** checks for dates only. You choose a time and confirm on the portal.
- **Assist** selects a time, which may temporarily hold a slot. You make the final decision.
- **Auto-book** is experimental. It can confirm once per authorization and may replace your current appointment.

Enter times as shown on the PF website. If prompted, copy the exact Portuguese office and service names from your application. If you are unsure, use **Alert**. A mismatch on the final screen stops confirmation, but a temporary hold may already exist. Check the official record and receipt before unlocking or trying again. Reaching the email step alone does not prove a booking succeeded.

### Privacy and phone alerts

The extension runs in your browser. Settings, office and service details, dates and task status stay in your browser profile. Desktop alerts may show office IDs and dates. Never enter names, passwords, identity documents or application numbers into the extension.

Phone alerts are optional. Test delivery on your device first. When you test or send a notification, ntfy receives your topic name or Bark receives your device key. The message omits appointment dates and application details. The browser stores the Bark key without additional encryption by the extension. Anyone who knows a public ntfy topic can read and post messages. Keep topic names, QR codes, keys and personal portal links private.

### Development and license

Load `extension/` directly for the full edition or build it with `./tools/package.ps1`. For the alerts edition, run `./tools/package-alerts.ps1` in PowerShell 7 and load `dist/PF-Facil-Alerts-0.2.0/`. The editions share calendar identity checks and the QR library. The alerts package has no time lookup, hold or submission path. See [test results and reproduction steps](VERIFICATION.md).

PF Fácil is independent of the Brazilian government. The code is available under the [MIT license](LICENSE). See [third-party notices](extension/THIRD_PARTY.txt) for the QR library. No government software bundles or authenticated screenshots are distributed.
