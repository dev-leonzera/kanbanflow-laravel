<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Column extends Model
{
    use HasFactory;

    public const COMPLETION_TITLES = [
        'concluído',
        'concluido',
        'done',
        'finalizado',
        'feito',
        'pronto',
    ];

    protected $fillable = [
        'board_id',
        'title',
        'wip_limit',
        'order_position',
        'color',
    ];

    protected $casts = [
        'wip_limit' => 'integer',
        'order_position' => 'integer',
    ];

    public function isCompletionColumn(): bool
    {
        return in_array(mb_strtolower(trim($this->title)), self::COMPLETION_TITLES, true);
    }

    public function board(): BelongsTo
    {
        return $this->belongsTo(Board::class);
    }

    public function cards(): HasMany
    {
        return $this->hasMany(Card::class)->orderBy('order_position', 'asc');
    }
}
