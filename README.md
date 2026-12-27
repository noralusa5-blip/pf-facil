# PF Fácil · Agenda Brasil

**[Baixar só avisos · 下载仅提醒版](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.2.0/PF-Facil-Alerts-0.2.0.zip)**　·　**[Baixar versão completa · 下载完整版](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.2.0/PF-Facil-0.2.0.zip)**

[仅提醒版图文说明](docs/仅提醒版使用说明.md) · [完整版使用说明](使用说明.md) · [Notas da versão · 更新说明](https://github.com/noralusa5-blip/pf-facil/releases/tag/v0.2.0) · [Testes · 测试记录](VERIFICATION.md)

Extensão independente para Chrome e Edge no computador. Acompanha o calendário da Polícia Federal e avisa quando aparece uma data do seu interesse. A prévia **0.2.0** reconhece a unidade e o serviço selecionados na Agenda Web em português, sem lista fixa de cidades. Páginas com outro formato podem não funcionar.

电脑上的 Chrome 或 Edge 插件，帮你盯巴西联邦警察（PF）的预约日历。**0.2.0 全国适配预览版**支持巴西各地使用同一套葡语 Agenda Web 日历的网点和业务。你在官网选好一个网点，它就盯这个网点。一次只开一个版本。

| Edição · 版本 | Como funciona · 怎么选 |
| --- | --- |
| [Só avisos · 仅提醒版](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.2.0/PF-Facil-Alerts-0.2.0.zip) | **Recomendada.** Só avisa sobre datas. Você escolhe o horário e confirma. **第一次用推荐这个。** 只翻月查日期，不选时间、不占号、不提交。 |
| [Completa · 完整版](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.2.0/PF-Facil-0.2.0.zip) | Inclui seleção assistida e confirmação automática opcional. Pode substituir uma reserva atual. 可辅助选时，也可授权自动确认一次。改约可能替换原预约。 |

**Uso real.** Em São Paulo, um usuário relatou que recebeu um aviso e conseguiu agendar manualmente uma vaga para uma data bem próxima. A ampliação para outras regiões e a confirmação automática foram testadas em simulações locais. Não verificamos todas as unidades nem a entrega em celulares reais.

**实测情况**　圣保罗已有用户收到提醒后，自己在官网约到了很早的号。这是此前的使用反馈。新版在其他地区的识别和全自动预约都只做过离线模拟，尚未逐个网点实测。手机推送请先自行测试。

## Instalação e uso

1. Baixe um dos dois ZIPs acima e extraia os arquivos. Mantenha a pasta. Se já usa uma versão anterior, pare a tarefa, confira eventuais reservas pendentes e desative a versão antiga.
2. Abra `chrome://extensions` ou `edge://extensions`, ative o modo de desenvolvedor e carregue a pasta que contém `manifest.json`.
3. Entre na [Agenda Web da PF](https://servicos.pf.gov.br/agenda-web/acessar) ou pelo link do seu requerimento. Faça login e conclua a verificação. Escolha o serviço e a unidade. Deixe o calendário aberto em português, sem selecionar uma data.
4. Abra a extensão, confira a unidade, o serviço, a operação e o fuso da unidade. Se a página não mostrar os nomes, a extensão exibirá os códigos. Ajuste o fuso sugerido se necessário. Informe as datas e os dias da semana. Para reagendar, preencha a data da reserva atual e escolha um período anterior a ela.
5. Confirme os dados e clique em **Iniciar**. Mantenha a aba aberta e o computador acordado. A verificação ocorre aproximadamente a cada 15 minutos. Em períodos longos, os meses são consultados aos poucos. Para trocar de unidade ou serviço, pare a tarefa, faça a seleção no site e clique em **Detectar**.

Ao receber um aviso, consulte o calendário imediatamente. A disponibilidade pode mudar. Se aparecer uma verificação ou um pedido de login, conclua essa etapa no site. A extensão não resolve desafios de segurança.

### Versão completa

- **Avisar** mostra possíveis datas. Você escolhe e confirma no site.
- **Assistir** escolhe um horário e deixa a confirmação para você. Selecionar um horário pode reservar a vaga temporariamente.
- **Automático** é experimental. Você autoriza uma única confirmação. O reagendamento pode substituir a reserva atual.

Use os horários como aparecem no site, sem convertê-los. Se o calendário não mostrar a unidade ou o serviço por extenso, os modos Assistir e Automático podem pedir os nomes exatos em português. Não informe dados pessoais. Se tiver dúvida, use Avisar. Em algumas páginas o nome do serviço só aparece na confirmação. Se houver divergência, a extensão para e pode haver uma reserva temporária. Confira a situação e o comprovante na PF antes de tentar de novo. Chegar à etapa de e-mail não comprova o agendamento.

## 简单上手

1. 解压 ZIP，打开 `edge://extensions` 或 `chrome://extensions`，开启「开发者模式」，加载含有 `manifest.json` 的文件夹。升级前先停止并停用旧插件。
2. 自己登录 PF 官网，完成验证，选好业务和网点。看到葡语日历就停。打开插件，核对网点、业务、时区和预约类型。没有名称时会显示编号。
3. 选好日期和星期，改约时再填原预约日期。勾选核对框，点「开始监控」。电脑别休眠，浏览器和日历页别关。约每 15 分钟查一次。
4. 收到提醒后及时回官网选时间。换网点或业务时，先停止原任务，再去官网切换，回来点「重新识别」。

完整版的时段照官网显示填写。需要补充名称时，填官网上的葡语全称，不确定就用「仅提醒」。有些业务到最后才显示名称，核对不符时会暂停，此时可能已临时占号。请以官网记录和凭证为准。

## Privacidade · 隐私

A extensão roda no navegador, sem servidor próprio. Usa a página aberta e os identificadores das consultas do calendário. Não pede senha, data de nascimento ou protocolo. As preferências, os identificadores, os nomes da unidade e do serviço, as datas, o estado da tarefa e as configurações de aviso ficam no perfil do navegador. Os avisos no computador podem mostrar o código da unidade e datas. Não armazena a URL da sessão.

Para receber avisos no celular, use ntfy ou Bark e teste o recebimento. A chave do Bark é salva localmente sem criptografia adicional. Ao testar ou enviar avisos, o ntfy.sh recebe o tópico ou a api.day.app recebe a chave do aparelho. A mensagem contém o tipo de aviso e um link fixo para a PF, sem datas ou documentos. Qualquer pessoa que conheça um tópico público pode ler e publicar nele. Ao remover a configuração, cancele também a assinatura no celular.

手机推送可选。配置保存在浏览器内，发送时 ntfy 会收到频道名，Bark 会收到设备密钥。不要在公开反馈中贴出申请资料、二维码、频道名、推送密钥或带参数的官网网址。

## Development

Load `extension/` directly for the full edition or build it with `./tools/package.ps1`. For alerts, run `./tools/package-alerts.ps1` in PowerShell 7 and load `dist/PF-Facil-Alerts-0.2.0/`. The editions share the calendar identity helpers and QR library. The alerts package has no time lookup, hold or submission path. See [verification](VERIFICATION.md) for offline reproduction.

Independent project. No affiliation with the Brazilian government. Code is distributed under the [MIT license](LICENSE). See [third-party notices](extension/THIRD_PARTY.txt) for the QR library. No government bundles or authenticated screenshots are distributed.
