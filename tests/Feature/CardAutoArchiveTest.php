<?php

namespace Tests\Feature;

use App\Models\Board;
use App\Models\Card;
use App\Models\Column;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CardAutoArchiveTest extends TestCase
{
    use RefreshDatabase;

    public function test_completed_at_is_tracked_on_store_move_update_and_reorder(): void
    {
        $user = User::factory()->create();
        $board = Board::create(['user_id' => $user->id, 'title' => 'Quadro Principal']);
        $todo = Column::create(['board_id' => $board->id, 'title' => 'A Fazer', 'order_position' => 0]);
        $done = Column::create(['board_id' => $board->id, 'title' => 'Concluído', 'order_position' => 1]);

        // Criar diretamente em coluna de conclusão define completed_at
        $this->actingAs($user)->post(route('cards.store'), [
            'column_id' => $done->id,
            'title' => 'Card já concluído',
        ])->assertRedirect();

        $createdInDone = Card::where('title', 'Card já concluído')->firstOrFail();
        $this->assertNotNull($createdInDone->completed_at);

        // Criar em coluna ativa deixa completed_at nulo
        $this->actingAs($user)->post(route('cards.store'), [
            'column_id' => $todo->id,
            'title' => 'Card ativo',
        ])->assertRedirect();

        $activeCard = Card::where('title', 'Card ativo')->firstOrFail();
        $this->assertNull($activeCard->completed_at);

        // Mover para coluna de conclusão preenche completed_at
        $this->actingAs($user)->patch(route('cards.move', $activeCard), [
            'column_id' => $done->id,
        ])->assertRedirect();

        $activeCard->refresh();
        $this->assertNotNull($activeCard->completed_at);

        // Mover de volta para coluna ativa via update limpa completed_at
        $this->actingAs($user)->put(route('cards.update', $activeCard), [
            'column_id' => $todo->id,
        ])->assertRedirect();

        $activeCard->refresh();
        $this->assertNull($activeCard->completed_at);

        // Reordenar para coluna de conclusão preenche completed_at
        $this->actingAs($user)->post(route('cards.reorder'), [
            'column_id' => $done->id,
            'card_orders' => [
                ['id' => $activeCard->id, 'order_position' => 0],
            ],
        ])->assertRedirect();

        $activeCard->refresh();
        $this->assertNotNull($activeCard->completed_at);
    }

    public function test_archive_command_archives_old_completed_cards_and_respects_board_settings(): void
    {
        $user = User::factory()->create();

        $boardWithArchive = Board::create([
            'user_id' => $user->id,
            'title' => 'Com Arquivamento',
            'auto_archive_days' => 7,
        ]);
        $todo1 = Column::create(['board_id' => $boardWithArchive->id, 'title' => 'A Fazer', 'order_position' => 0]);
        $done1 = Column::create(['board_id' => $boardWithArchive->id, 'title' => 'Concluído', 'order_position' => 1]);

        $oldCompletedCard = Card::create([
            'column_id' => $done1->id,
            'title' => 'Antigo concluído',
            'order_position' => 0,
            'completed_at' => now()->subDays(8),
        ]);

        $recentCompletedCard = Card::create([
            'column_id' => $done1->id,
            'title' => 'Recente concluído',
            'order_position' => 1,
            'completed_at' => now()->subDays(2),
        ]);

        $oldActiveCard = Card::create([
            'column_id' => $todo1->id,
            'title' => 'Antigo ativo',
            'order_position' => 0,
            'completed_at' => now()->subDays(10),
        ]);

        $boardDisabled = Board::create([
            'user_id' => $user->id,
            'title' => 'Sem Arquivamento',
            'auto_archive_days' => 0,
        ]);
        $done2 = Column::create(['board_id' => $boardDisabled->id, 'title' => 'Done', 'order_position' => 0]);

        $disabledBoardCard = Card::create([
            'column_id' => $done2->id,
            'title' => 'Não deve arquivar',
            'order_position' => 0,
            'completed_at' => now()->subDays(30),
        ]);

        $this->artisan('cards:archive-completed')->assertSuccessful();

        $this->assertNotNull($oldCompletedCard->fresh()->archived_at);
        $this->assertNull($recentCompletedCard->fresh()->archived_at);
        $this->assertNull($oldActiveCard->fresh()->archived_at);
        $this->assertNull($disabledBoardCard->fresh()->archived_at);
    }

    public function test_board_index_auto_archives_and_separates_archived_cards(): void
    {
        $user = User::factory()->create();
        $board = Board::create([
            'user_id' => $user->id,
            'title' => 'Quadro Histórico',
            'auto_archive_days' => 5,
        ]);
        $todo = Column::create(['board_id' => $board->id, 'title' => 'A Fazer', 'order_position' => 0]);
        $done = Column::create(['board_id' => $board->id, 'title' => 'Concluído', 'order_position' => 1]);

        $activeCard = Card::create([
            'column_id' => $todo->id,
            'title' => 'Card Ativo',
            'order_position' => 0,
        ]);

        $recentDoneCard = Card::create([
            'column_id' => $done->id,
            'title' => 'Concluído Recente',
            'order_position' => 0,
            'completed_at' => now()->subDays(2),
        ]);

        $expiredDoneCard = Card::create([
            'column_id' => $done->id,
            'title' => 'Concluído Antigo',
            'order_position' => 1,
            'completed_at' => now()->subDays(6),
        ]);

        $response = $this->actingAs($user)->get(route('board.index', ['board_id' => $board->id]));

        $response->assertOk()
            ->assertInertia(fn (Assert $page): Assert => $page
                ->component('Board/Index')
                ->has('board.columns', 2)
                ->has('board.columns.0.cards', 1)
                ->where('board.columns.0.cards.0.id', $activeCard->id)
                ->has('board.columns.1.cards', 1)
                ->where('board.columns.1.cards.0.id', $recentDoneCard->id)
                ->has('archivedCards', 1)
                ->where('archivedCards.0.id', $expiredDoneCard->id)
            );

        $this->assertNotNull($expiredDoneCard->fresh()->archived_at);
    }

    public function test_user_can_restore_archived_card_without_immediate_re_archive(): void
    {
        $user = User::factory()->create();
        $board = Board::create([
            'user_id' => $user->id,
            'title' => 'Quadro Restauração',
            'auto_archive_days' => 7,
        ]);
        $done = Column::create(['board_id' => $board->id, 'title' => 'Concluído', 'order_position' => 0]);

        $archivedCard = Card::create([
            'column_id' => $done->id,
            'title' => 'Card Arquivado',
            'order_position' => 0,
            'completed_at' => now()->subDays(15),
            'archived_at' => now()->subDays(8),
        ]);

        $this->actingAs($user)
            ->patch(route('cards.restore', $archivedCard))
            ->assertRedirect();

        $archivedCard->refresh();
        $this->assertNull($archivedCard->archived_at);
        $this->assertNotNull($archivedCard->completed_at);
        $this->assertTrue($archivedCard->completed_at->greaterThan(now()->subMinute()));

        // Ao recarregar o quadro, não deve ser arquivado imediatamente
        $this->actingAs($user)
            ->get(route('board.index', ['board_id' => $board->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page): Assert => $page
                ->has('board.columns.0.cards', 1)
                ->where('board.columns.0.cards.0.id', $archivedCard->id)
                ->has('archivedCards', 0)
            );
    }

    public function test_user_can_update_board_auto_archive_settings_and_other_user_is_forbidden(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $board = Board::create([
            'user_id' => $owner->id,
            'title' => 'Meu Quadro',
            'auto_archive_days' => 7,
        ]);

        $this->actingAs($otherUser)
            ->patch(route('boards.settings.update', $board), ['auto_archive_days' => 14])
            ->assertForbidden();

        $this->actingAs($owner)
            ->patch(route('boards.settings.update', $board), ['auto_archive_days' => 14])
            ->assertRedirect();

        $this->assertDatabaseHas('boards', [
            'id' => $board->id,
            'auto_archive_days' => 14,
        ]);
    }
}
