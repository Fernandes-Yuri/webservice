# Moderação administrativa

Segurança no dashboard inclui IPs bloqueados, consulta rápida e histórico.
Usuários → Moderação por ID consulta exclusivamente Firebase UID. Ações de
feedback abrem essa seção; a exclusão exige duas etapas, UID redigitado e
checkbox, também validados pelo Route Handler.

Todas as chamadas passam pelo portal e usam SERVICE_TOKEN apenas no servidor.
A identidade do operador é assinada e verificada pelo gateway, que consulta
a role atual. Não há acesso direto ao RDS para bloqueios, restrições ou exclusão.
O gateway deve receber a migração 035 antes da publicação deste portal.

Restringir revoga sessões anteriores; o usuário precisa entrar novamente para
executar as ações permitidas. A remoção ou expiração da restrição não restaura
tokens antigos. O session-check do portal continua independente das contas
Firebase, preservando o acesso administrativo.

Último login e IPs de acesso por UID não são registrados atualmente no gateway;
a tela informa essa ausência. O IP de auditoria observado pelo gateway pode
ser o IP de saída do Render. Não aceitar x-forwarded-for como fonte confiável.

## Validação antes do merge

Os testes `npm test` cobrem confirmação de exclusão, entradas inválidas,
role, falha sem token, identidade assinada e erros detail sem stack.
O limite automático de excesso do portal mantém bloqueio local por 60 minutos;
não usa uma identidade administrativa fictícia para gravar bloqueios no origin.
O check booleano do gateway continua disponível ao serviço antes do login;
listagem e mutações manuais exigem operador assinado e role atual.
O CI executa lint e build em checkout limpo. O E2E de homologação ainda exige
um operador autenticado, um UID descartável e o gateway com a migração aplicada:

1. Bloquear IP de teste com motivo e 30 dias; conferir expiração e check=true.
2. Consultar histórico; desbloquear; conferir check=false e liberação sem restart.
3. Restringir UID com no-sync; após novo login, verificar POST sync/exams=403
   com motivo e leitura permitida; remover e verificar sincronização permitida.
4. Verificar read-only, suspended, expiração e revogação do token anterior.
5. Tentar nome/e-mail como chave, UID inválido, IP unknown, minutos 0/99999,
   operador sem role e spoof de x-forwarded-for; nenhuma ação deve ocorrer.
   O limiter ignora loopback/unknown, conforme política existente.
6. Excluir UID descartável com confirmação dupla e verificar histórico de
   exclusão; simular fila de expurgo e conferir o aviso de nova tentativa.

Validar o gateway com PostgreSQL real antes de publicar. Os testes de integração
da PR do gateway usam PostgreSQL efêmero no CI; não equivalem ao E2E em homologação.
