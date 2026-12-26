# PF Fácil · Agenda SP

[仅提醒版图文说明](docs/仅提醒版使用说明.md) · [完整版使用说明](使用说明.md) · [Testes e limitações](VERIFICATION.md)

Extensão independente para Chrome e Edge. Acompanha o calendário em português da Polícia Federal para registro após publicação no DOU, nas unidades DELEMIG e PAESTP de São Paulo. Não é um serviço do governo.

**Prévia 0.1.3** · Para começar, recomendamos a edição **Só avisos**. 首次使用建议选**仅提醒版**。

## Downloads · 下载安装包

| Edição · 版本 | O que faz · 功能 | Uso real · 实测情况 |
| --- | --- | --- |
| [Só avisos · 仅提醒版](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.1.3/PF-Facil-Alerts-0.1.3.zip) | Avisa sobre datas. Você escolhe o horário e confirma. 只提醒，不占号、不提交。 | Um usuário relatou que recebeu o aviso e conseguiu agendar manualmente uma vaga para uma data bem próxima. **已有人实测成功**，收到提醒后，自己在官网约到了很早的号。 |
| [Completa · 完整版](https://github.com/noralusa5-blip/pf-facil/releases/download/v0.1.3/PF-Facil-0.1.3.zip) | Inclui seleção assistida e envio automático opcional. 包含辅助选时和自动预约，改约可能替换原预约。 | O agendamento automático só foi testado em simulações locais. **全自动预约还没在官网实跑过**，只做过离线模拟测试。 |

Use uma edição por vez. Os arquivos “Source code” contêm o projeto inteiro. Escolha um dos ZIPs acima para instalar.

**非官方试用版**，适用圣保罗 DELEMIG、PAESTP 的葡语 DOU 登记日历。号源随时会变，收到提醒后请及时回官网确认。一次只启用一个版本。请勿在公开反馈中贴出申请资料、频道名、推送二维码或密钥。

## Instalação local

1. Extraia o ZIP da extensão. No Chrome ou Edge, abra `chrome://extensions` ou `edge://extensions`, ative o modo de desenvolvedor e carregue a pasta com `manifest.json`. Se estiver usando este repositório, escolha `extension`. Use um perfil sem outros assistentes de agendamento.
2. Abra a [Agenda Web da PF](https://servicos.pf.gov.br/agenda-web/acessar) ou o fluxo oficial do seu requerimento. Identifique-se, conclua a verificação e abra o calendário da unidade. Caso a aba já estivesse aberta durante a instalação, entre novamente pelo portal.
3. Abra a extensão na aba do calendário. Confira a unidade e o tipo de operação. Para reagendar, informe a data **real** da reserva atual. Selecione datas futuras, dias e, quando aplicável, horários de São Paulo. O período deve terminar antes da reserva atual.
4. Na edição de avisos, confira os dados e clique em **Iniciar**. Na completa, comece com **Avisar**. A extensão acompanha uma aba e uma unidade por vez. Mantenha o computador acordado e a aba aberta. Uma rodada ocorre a cada 15 minutos, aproximadamente. Em intervalos de vários meses o calendário é percorrido gradualmente.
5. Opcionalmente, configure o celular. No ntfy, leia o QR no Android ou assine o tópico mostrado no aplicativo. No Bark, informe a chave do dispositivo. Teste e confira o recebimento antes de depender do aviso.

| Modo da edição completa | Efeito |
| --- | --- |
| Avisar | Avisa sobre datas candidatas. Não verifica os horários nem reserva. |
| Assistir | Seleciona um horário e abre a confirmação para você. Selecionar já pode reservar a vaga temporariamente. |
| Automático | Experimental. Permite um clique final por autorização. Pode substituir sua reserva atual. Confira as regras do serviço antes de usar. |

Se a página mudar, pedir intervenção ou bloquear o acesso, volte ao portal e confira a situação. Em caso de dúvida sobre o envio, consulte sua reserva e o comprovante antes de desbloquear a tarefa. A etapa de e-mail não comprova por si só a nova data. O botão de parada não desfaz uma ação já enviada.

## Privacidade

A extensão roda no navegador, sem servidor próprio. Ela não pede senha, data de nascimento ou número de protocolo. Lê elementos da página e metadados das consultas do próprio portal. Não salva o endereço da sessão nem os parâmetros da URL. Dados locais incluem preferências, datas, unidade, último estado e, se ativado, o destino de avisos. A chave do Bark fica no armazenamento local do perfil, sem criptografia adicional do aplicativo. Use um perfil pessoal.

Os avisos no computador podem exibir a unidade e as datas. Nos testes e avisos para celular, o ntfy.sh recebe o nome do canal ou a api.day.app recebe a chave do aparelho. A mensagem inclui o estado e um link fixo para o portal, sem datas ou documentos. Quem conhece o nome de um tópico público pode ler e publicar nele. Mantenha o tópico em sigilo. **Remover** apaga a configuração local de envio. Cancele também a assinatura no celular. A remoção da extensão apaga os dados locais da extensão.

Ao relatar um problema, omita dados pessoais, códigos de solicitação, QR codes, canais e chaves.

## Development

For the full edition, load `extension/` as an unpacked Manifest V3 extension or build the ZIP with `./tools/package.ps1`. For the alerts edition, run `./tools/package-alerts.ps1` in PowerShell 7 and load the resulting `dist/PF-Facil-Alerts-0.1.3/` folder. The build takes the QR library and notices from the full edition and includes the separate alert scripts and bell icons. The ZIP contains all runtime files. See [verification](VERIFICATION.md) for offline tests. Each extension works on one user-authorized calendar. Neither solves challenges, submits login forms, requests independent PF endpoints, cancels appointments or retries ambiguous submissions.

The extension code uses the [MIT license](LICENSE). QR library notices are in [THIRD_PARTY.txt](extension/THIRD_PARTY.txt). No government assets or authenticated page captures are distributed.
