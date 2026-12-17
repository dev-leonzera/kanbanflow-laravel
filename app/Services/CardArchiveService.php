<?php

namespace App\Services;

use App\Models\Board;
use App\Models\Card;
use App\Models\Column;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class CardArchiveService
{
    /**
     * Arquiva cartões concluídos que ultrapassaram o limite de dias configurado no quadro.
     */
    public function archiveCompletedCardsForBoard(Board $board): int
    {
        if ($board->auto_archive_days === null || $board->auto_archive_days <= 0) {
            return 0;
        }

        $board->loadMissing('columns');

        $completionColumnIds = $board->columns
            ->filter(fn (Column $column): bool => $column->isCompletionColumn())
            ->pluck('id')
            ->all();

        if (empty($completionColumnIds)) {
            return 0;
        }

        $cutoff = now()->subDays($board->auto_archive_days);

        return Card::whereIn('column_id', $completionColumnIds)
            ->whereNull('archived_at')
            ->where(function (Builder $query) use ($cutoff): void {
                $query->where(function (Builder $sub) use ($cutoff): void {
                    $sub->whereNotNull('completed_at')
                        ->where('completed_at', '<=', $cutoff);
                })->orWhere(function (Builder $sub) use ($cutoff): void {
                    $sub->whereNull('completed_at')
                        ->where('updated_at', '<=', $cutoff);
                });
            })
            ->update(['archived_at' => now()]);
    }

    /**
     * Arquiva cartões concluídos elegíveis em todos os quadros com auto-arquivamento ativo.
     */
    public function archiveCompletedCardsForAllBoards(): int
    {
        $archivedTotal = 0;

        Board::with('columns')
            ->whereNotNull('auto_archive_days')
            ->where('auto_archive_days', '>', 0)
            ->chunkById(100, function (Collection $boards) use (&$archivedTotal): void {
                foreach ($boards as $board) {
                    $archivedTotal += $this->archiveCompletedCardsForBoard($board);
                }
            });

        return $archivedTotal;
    }
}
