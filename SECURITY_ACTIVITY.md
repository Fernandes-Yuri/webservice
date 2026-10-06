# Portal: atividade suspeita

Em `/dashboard/atividade`, administradores consultam grupos por IP ou UID, motivos, pontuação, país/região quando disponíveis, horários, recusas e histórico de requisições. O painel atualiza a cada 30 segundos enquanto a aba está visível. Consultas usam sessão administrativa validada e identidade assinada no proxy; o navegador não recebe token de serviço.

Bloquear um IP exige confirmação, motivo e duração. O link de UID abre a moderação existente. Nenhuma nova ação automática é disparada pela pontuação. Volume sozinho não indica ataque; IPs compartilhados precisam de análise.

Login em dois passos e feedback encaminhados ao gateway incluem metadados assinados do visitante. O IP só é informado quando a configuração atual comprova o proxy; caso contrário fica desconhecido. País/região do visitante do portal permanecem ausentes nesta etapa. Requisições recusadas pelo próprio portal antes de chegar ao gateway não fazem parte desta coleta.

A API mantém eventos por 7 dias, sem corpo JSON, dados clínicos ou credenciais. A interface mostra perdas na fila e falhas de persistência. Pontuação e localização são sinais para investigar, não prova de interceptação por Burp Suite.

Homologação: verificar um acesso legítimo, UID divergente, campo reservado no perfil, histórico por IP/UID e ação manual com motivo; confirmar que viewer não acessa os endpoints e que o IP do servidor Render não aparece como visitante quando a origem não é comprovada.
