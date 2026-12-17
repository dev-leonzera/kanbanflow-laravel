<?php

namespace App\Console\Commands;

use App\Services\CardArchiveService;
use Illuminate\Console\Command;

class ArchiveCompletedCards extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'cards:archive-completed';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Arquiva automaticamente cartões concluídos que ultrapassaram o prazo configurado em cada quadro';

    /**
     * Execute the console command.
     */
    public function handle(CardArchiveService $archiveService): int
    {
        $archivedCount = $archiveService->archiveCompletedCardsForAllBoards();

        $this->info("Arquivamento concluído. {$archivedCount} cartão(ões) movido(s) para o histórico.");

        return Command::SUCCESS;
    }
}
