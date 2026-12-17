# Auto-arquivamento e Histórico de Cards Concluídos

**Data:** 2026-12-16
**Status:** Aguardando aprovação

## Objetivo e Motivação
Manter a coluna *Concluído* visualmente limpa no dia a dia, movendo automaticamente cards finalizados há mais de um determinado período para um painel de Histórico (arquivados), sem perder os dados e permitindo consulta ou restauração.

## Escopo
### Inclui
- Registro da data de conclusão (`completed_at`) no `Card` sempre que ele entrar em uma coluna de conclusão (e limpeza de `completed_at` caso seja movido de volta para uma coluna ativa).
- Registro da data de arquivamento (`archived_at`) no `Card` para tirá-lo das colunas ativas do quadro.
- Configuração por quadro (`auto_archive_days` em `boards`, padrão `7` dias; `null` ou `0` desativa o arquivamento automático).
- Comando agendado no Laravel (`cards:archive-completed`) executando periodicamente via `routes/console.php`, além de arquivamento sob demanda ao carregar o quadro (garantindo funcionamento mesmo em ambientes locais sem cron rodando).
- Botão **Histórico** no cabeçalho do quadro (com contador de cards arquivados) que abre um modal/painel listando os cards arquivados com busca simples, visualização e botão **Restaurar** (que devolve o card para a coluna original ou primeira coluna disponível, limpando `archived_at`).
- Ajuste nas configurações do quadro para editar o prazo de auto-arquivamento (em dias, ou desativado).
- Cobertura de testes automatizados (feature tests) e atualização do `config/changelog.php`.

### Não inclui (Non-goals)
- Exclusão definitiva automática de cards arquivados.
- Relatórios analíticos avançados ou exportação do histórico.
- Nova coluna horizontal no quadro Kanban.

## Abordagens Consideradas
1. **Painel/Modal de Histórico (Arquivados) fora do quadro — Escolhida:**
   - *Prós:* Limpa o quadro completamente sem adicionar mais uma coluna horizontal; separa trabalho ativo de histórico.
   - *Contras:* Adiciona campos de estado (`completed_at`, `archived_at`) e um novo modal/painel na UI.
2. **Coluna "Histórico" recolhida no próprio quadro — Descartada:**
   - *Prós:* Reaproveita o modelo atual de colunas e drag-and-drop.
   - *Contras:* Ainda ocupa espaço horizontal no quadro e mistura histórico antigo com o fluxo ativo.

## Decisões Técnicas (Propostas do Builder)
- **Identificação de coluna de conclusão:** Centralizar em um helper no modelo `Column::isCompletionColumn()` usando a mesma lista já adotada em `CheckCardDeadlines` (`concluído`, `concluido`, `done`, `finalizado`, `feito`, `pronto`), evitando duplicação.
- **Migração de cards já concluídos:** Ao rodar a migration ou arquivamento, cards que já estão em colunas de conclusão sem `completed_at` passam a usar `updated_at` como referência (ou `completed_at` preenchido na migration) para não ficarem presos indefinidamente.
- **Restauração:** Restaurar um card limpa `archived_at` e reinicia `completed_at` (se voltar para uma coluna de conclusão, recebe `now()` para não ser re-arquivado imediatamente).
- **UI:** Seguir a identidade visual atual do `Board/Index` (botão discreto no header + modal limpo com busca e ação de restaurar).
