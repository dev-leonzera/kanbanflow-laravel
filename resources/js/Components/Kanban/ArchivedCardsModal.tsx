import React, { useMemo, useState } from 'react';
import Modal from '@/Components/Modal';
import { Board, Card } from '@/types/kanban';
import { router } from '@inertiajs/react';
import { Archive, Calendar, Clock, RotateCcw, Search, Trash2, X } from 'lucide-react';

interface ArchivedCardsModalProps {
    show: boolean;
    onClose: () => void;
    board: Board;
    archivedCards: Card[];
}

const ARCHIVE_DELAY_OPTIONS = [
    { value: 0, label: 'Desativado' },
    { value: 1, label: 'Após 1 dia' },
    { value: 3, label: 'Após 3 dias' },
    { value: 7, label: 'Após 7 dias' },
    { value: 14, label: 'Após 14 dias' },
    { value: 30, label: 'Após 30 dias' },
];

const PRIORITY_BADGES: Record<Card['priority'], { label: string; className: string }> = {
    low: { label: 'Baixa', className: 'bg-slate-800 text-slate-300 border-slate-700' },
    medium: { label: 'Média', className: 'bg-sky-950/60 text-sky-300 border-sky-800/70' },
    high: { label: 'Alta', className: 'bg-amber-950/60 text-amber-300 border-amber-800/70' },
    urgent: { label: 'Urgente', className: 'bg-rose-950/60 text-rose-300 border-rose-800/70' },
};

function formatDate(dateString?: string | null): string {
    if (!dateString) {
        return '—';
    }

    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) {
        return '—';
    }

    return parsed.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

export const ArchivedCardsModal: React.FC<ArchivedCardsModalProps> = ({
    show,
    onClose,
    board,
    archivedCards,
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [processingCardId, setProcessingCardId] = useState<number | null>(null);
    const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

    const currentAutoArchiveDays = board.auto_archive_days ?? 7;

    const filteredCards = useMemo(() => {
        const query = searchTerm.trim().toLowerCase();
        if (!query) {
            return archivedCards;
        }

        return archivedCards.filter((card) => {
            const matchesTitle = card.title.toLowerCase().includes(query);
            const matchesDesc = Boolean(card.description?.toLowerCase().includes(query));
            const matchesLabel = Boolean(
                card.labels?.some((lbl) => lbl.name.toLowerCase().includes(query))
            );
            return matchesTitle || matchesDesc || matchesLabel;
        });
    }, [archivedCards, searchTerm]);

    const handleChangeAutoArchiveDays = (days: number) => {
        setIsUpdatingSettings(true);
        router.patch(
            `/boards/${board.id}/settings`,
            { auto_archive_days: days },
            {
                preserveScroll: true,
                onFinish: () => setIsUpdatingSettings(false),
            }
        );
    };

    const handleRestore = (cardId: number) => {
        setProcessingCardId(cardId);
        router.patch(
            `/cards/${cardId}/restore`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setProcessingCardId(null),
            }
        );
    };

    const handleDelete = (card: Card) => {
        if (!window.confirm(`Excluir permanentemente o cartão "${card.title}" do histórico?`)) {
            return;
        }

        setProcessingCardId(card.id);
        router.delete(`/cards/${card.id}`, {
            preserveScroll: true,
            onFinish: () => setProcessingCardId(null),
        });
    };

    return (
        <Modal show={show} onClose={onClose} maxWidth="2xl">
            <div className="flex flex-col max-h-[85vh] bg-slate-900 text-slate-100">
                {/* Cabeçalho */}
                <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-800">
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-800 text-emerald-400">
                            <Archive className="h-4 w-4" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-base font-semibold text-slate-100">
                                    Histórico de Concluídos
                                </h3>
                                <span className="inline-flex items-center rounded-sm border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[11px] font-mono text-slate-300">
                                    {archivedCards.length}
                                </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Cartões concluídos são movidos automaticamente para cá após o prazo definido.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fechar histórico"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Controles: Busca e Prazo de Auto-arquivamento */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-3 border-b border-slate-800 bg-slate-950/60">
                    <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Buscar no histórico por título, descrição ou etiqueta..."
                            className="h-8 w-full rounded-md border border-slate-700 bg-slate-900 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 focus:border-slate-500 focus:outline-none"
                        />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <label
                            htmlFor="auto-archive-days-select"
                            className="text-xs text-slate-400 flex items-center gap-1 whitespace-nowrap"
                        >
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
                            Arquivar:
                        </label>
                        <select
                            id="auto-archive-days-select"
                            value={currentAutoArchiveDays}
                            disabled={isUpdatingSettings}
                            onChange={(e) => handleChangeAutoArchiveDays(Number(e.target.value))}
                            className="h-8 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 focus:border-slate-500 focus:outline-none disabled:opacity-60"
                        >
                            {ARCHIVE_DELAY_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Lista de Cards Arquivados */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
                    {filteredCards.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-800 bg-slate-950/40 px-4 py-10 text-center">
                            <Archive className="h-8 w-8 text-slate-600 mb-2" />
                            <p className="text-sm font-medium text-slate-300">
                                {archivedCards.length === 0
                                    ? 'Nenhum cartão arquivado ainda'
                                    : 'Nenhum cartão encontrado para essa busca'}
                            </p>
                            <p className="text-xs text-slate-500 mt-1 max-w-sm">
                                {archivedCards.length === 0
                                    ? currentAutoArchiveDays > 0
                                        ? `Cartões na coluna Concluído serão arquivados automaticamente após ${currentAutoArchiveDays} ${currentAutoArchiveDays === 1 ? 'dia' : 'dias'}.`
                                        : 'O auto-arquivamento está desativado neste quadro.'
                                    : 'Tente outro termo de busca ou limpe o filtro acima.'}
                            </p>
                        </div>
                    ) : (
                        filteredCards.map((card) => {
                            const priorityBadge = PRIORITY_BADGES[card.priority] ?? PRIORITY_BADGES.medium;
                            const isBusy = processingCardId === card.id;

                            return (
                                <div
                                    key={card.id}
                                    className="rounded-md border border-slate-800 bg-slate-950/70 p-3.5 hover:border-slate-700 transition-colors"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 flex-1 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h4 className="text-sm font-medium text-slate-100 break-words">
                                                    {card.title}
                                                </h4>
                                                {card.column && (
                                                    <span className="inline-flex items-center gap-1 rounded-sm border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-300">
                                                        <span
                                                            className="h-1.5 w-1.5 rounded-full"
                                                            style={{
                                                                backgroundColor: card.column.color || '#10b981',
                                                            }}
                                                        />
                                                        {card.column.title}
                                                    </span>
                                                )}
                                                <span
                                                    className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[11px] font-medium ${priorityBadge.className}`}
                                                >
                                                    {priorityBadge.label}
                                                </span>
                                            </div>

                                            {card.description && (
                                                <p className="text-xs text-slate-400 line-clamp-2">
                                                    {card.description}
                                                </p>
                                            )}

                                            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-slate-500">
                                                <span className="inline-flex items-center gap-1 font-mono">
                                                    <Calendar className="h-3 w-3" />
                                                    Arquivado em {formatDate(card.archived_at)}
                                                </span>
                                                {card.completed_at && (
                                                    <span className="font-mono">
                                                        • Concluído em {formatDate(card.completed_at)}
                                                    </span>
                                                )}
                                                {card.labels?.map((label) => (
                                                    <span
                                                        key={label.id}
                                                        className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-medium text-slate-100"
                                                        style={{
                                                            backgroundColor: `${label.color_hex}26`,
                                                            border: `1px solid ${label.color_hex}66`,
                                                        }}
                                                    >
                                                        {label.name}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => handleRestore(card.id)}
                                                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 hover:text-white disabled:opacity-50 transition-colors"
                                                title="Restaurar cartão para o quadro"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5" />
                                                Restaurar
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => handleDelete(card)}
                                                className="inline-flex items-center justify-center rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-900/70 hover:bg-rose-950/40 hover:text-rose-300 disabled:opacity-50 transition-colors"
                                                title="Excluir permanentemente"
                                                aria-label={`Excluir ${card.title}`}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </Modal>
    );
};
