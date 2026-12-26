# PF Fácil · Agenda SP

[中文使用说明](使用说明.md) · [Testes e limitações](VERIFICATION.md)

**Só quer receber avisos?** Use o ZIP `PF-Facil-Alerts-0.1.2.zip` com o ícone de sino. A extensão percorre os meses e avisa quando uma data atende ao filtro. Você escolhe o dia e o horário no portal. Use uma edição por vez na mesma página. As instruções de agendamento abaixo descrevem a edição completa.

**只想收提醒？** 选铃铛图标的 [仅提醒版](alerts/使用说明.txt)。它只会翻月查看日期，选具体日期、时间和确认预约都由你自己操作。同一张日历只开一个版本。

Extensão independente para o calendário **em português** da Polícia Federal, para registro após publicação no DOU em São Paulo (DELEMIG ou PAESTP). Não é um serviço do governo. A versão 0.1.2 é experimental. Os testes locais incluíram componentes de uma versão anterior do portal com dados fictícios. A compatibilidade com o portal autenticado ainda precisa de validação.

Na versão 0.1.2, se o navegador substituir a aba monitorada ao descartá-la, a extensão interrompe a tarefa. Confira o portal antes de autorizar outra tentativa. A extensão confere a unidade no cartão e na confirmação. Se o botão indicar outra operação, ela para. Se um aviso de datas falhar, a extensão tenta esse canal de novo somente ao observar as mesmas datas. Isso não repete o envio de uma reserva.

## Instalação local

1. Extraia o ZIP da extensão. No Chrome ou Edge, abra `chrome://extensions` ou `edge://extensions`, ative o modo de desenvolvedor e carregue a pasta com `manifest.json`. Se estiver usando este repositório, escolha `extension`. Use um perfil sem outros assistentes de agendamento.
2. Abra a [Agenda Web da PF](https://servicos.pf.gov.br/agenda-web/acessar) ou o fluxo oficial do seu requerimento. Identifique-se, conclua a verificação e abra o calendário da unidade. Caso a aba já estivesse aberta durante a instalação, entre novamente pelo portal.
3. Abra a extensão na aba do calendário. Confira a unidade e o tipo de operação. Para reagendar, informe a data **real** da reserva atual. Selecione datas futuras, dias e, quando aplicável, horários de São Paulo. O período deve terminar antes da reserva atual.
4. Comece com **Avisar**. A extensão tem uma tarefa por perfil, em uma aba e uma unidade por vez. Mantenha o navegador aberto. Uma rodada ocorre a cada 15 minutos, aproximadamente. Em intervalos de vários meses o calendário é percorrido gradualmente.
5. Opcionalmente, configure o celular. No ntfy, leia o QR no Android ou assine o tópico mostrado no aplicativo. No Bark, informe a chave do dispositivo. Teste e confira o recebimento antes de depender do aviso.

| Modo | Efeito |
| --- | --- |
| Avisar | Avisa sobre datas candidatas. Não verifica os horários nem reserva. |
| Assistir | Seleciona um horário e abre a confirmação para você. Selecionar já pode reservar a vaga temporariamente. |
| Automático | Experimental. Permite um clique final por autorização. Pode substituir sua reserva atual. Confira as regras do serviço antes de usar. |

Se a página mudar, pedir intervenção ou bloquear o acesso, volte ao portal e confira a situação. Em caso de dúvida sobre o envio, consulte sua reserva e o comprovante antes de desbloquear a tarefa. A etapa de e-mail não comprova por si só a nova data. O botão de parada não desfaz uma ação já enviada.

## Privacidade

A extensão roda no navegador, sem servidor próprio. Ela não pede senha, data de nascimento ou número de protocolo. Lê elementos da página e metadados das consultas do próprio portal. Não salva o endereço da sessão nem os parâmetros da URL. Dados locais incluem preferências, datas, unidade, último estado e, se ativado, o destino de avisos. A chave do Bark fica no armazenamento local do perfil, sem criptografia adicional do aplicativo. Use um perfil pessoal.

O envio opcional passa por ntfy.sh ou api.day.app, com um texto de estado e link fixo para o portal, sem datas ou documentos. Quem conhece o nome de um tópico público pode ler e publicar nele. Mantenha o tópico em sigilo. **Remover** apaga a configuração local de envio. Cancele também a assinatura no celular. A remoção da extensão apaga os dados locais da extensão.

## Development

For the full edition, load `extension/` as an unpacked Manifest V3 extension. For the alerts edition, run `./tools/package-alerts.ps1` in PowerShell 7 and load the resulting `dist/PF-Facil-Alerts-0.1.2/` folder. The build takes the QR library and notices from the full edition and includes the separate alert scripts and bell icons. The ZIP contains all runtime files. See [verification](VERIFICATION.md) for offline tests. Each extension works on one user-authorized calendar. Neither solves challenges, submits login forms, requests independent PF endpoints, cancels appointments or retries ambiguous submissions.

The extension code uses the [MIT license](LICENSE). QR library notices are in [THIRD_PARTY.txt](extension/THIRD_PARTY.txt). No government assets or authenticated page captures are distributed.
