<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('boards', function (Blueprint $table): void {
            $table->unsignedSmallInteger('auto_archive_days')->nullable()->default(7)->after('color_theme');
        });

        Schema::table('cards', function (Blueprint $table): void {
            $table->timestamp('completed_at')->nullable()->index()->after('estimate_minutes');
            $table->timestamp('archived_at')->nullable()->index()->after('completed_at');
        });

        $completionTitles = ['concluído', 'concluido', 'done', 'finalizado', 'feito', 'pronto'];

        $completionColumnIds = DB::table('columns')
            ->get(['id', 'title'])
            ->filter(fn (object $column): bool => in_array(mb_strtolower(trim((string) $column->title)), $completionTitles, true))
            ->pluck('id');

        if ($completionColumnIds->isNotEmpty()) {
            DB::table('cards')
                ->whereIn('column_id', $completionColumnIds)
                ->whereNull('completed_at')
                ->update(['completed_at' => DB::raw('updated_at')]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('cards', function (Blueprint $table): void {
            $table->dropIndex(['completed_at']);
            $table->dropIndex(['archived_at']);
            $table->dropColumn(['completed_at', 'archived_at']);
        });

        Schema::table('boards', function (Blueprint $table): void {
            $table->dropColumn('auto_archive_days');
        });
    }
};
