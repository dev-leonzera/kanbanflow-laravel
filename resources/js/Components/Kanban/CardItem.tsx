import React, { useState } from 'react';
import { Card, Column } from '@/types/kanban';
import {
    CheckSquare,
    Calendar,
    Clock,
    Flame,
    ArrowRightLeft,
    Play,
    Pause,
    ListPlus,
    ListCheck,
    Check,
} from 'lucide-react';
import { router } from '@inertiajs/react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { usePomodoro } from './PomodoroContext';

interface CardItemProps {
    card: Card;
    allColumns?: Column[];
    isCompletedColumn?: boolean;
    isActiveInTimer?: boolean;
    isOverlay?: boolean;
    onEdit: (card: Card) => void;
    onStartTimer?: (card: Card) => void;
}

export const CardItem: React.FC<CardItemProps> = ({
    card,
    allColumns = [],
    isCompletedColumn = false,
    isOverlay = false,
    onEdit,
}) => {
    const [isMoveMenuOpen, setIsMoveMenuOpen] = useState(false);

    const {
        activeCardId,
        isRunning,
        timeLeft,
        queueIds,
        startCard,
        togglePlay,
        addToQueue,
        removeFromQueue,
    } = usePomodoro();

    const isActive = activeCardId === card.id;
    const isTicking = isActive && isRunning;
    const queueIndex = queueIds.indexOf(card.id);
    const isInQueue = queueIndex !== -1;
    const queuePosition = queueIndex + 1;

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({
        id: card.id,
        data: {
            type: 'card',
            card,
        },
        disabled: isOverlay,
    });

    const style: React.CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
        ...(card.color ? { borderLeftWidth: '4px', borderLeftColor: card.color } : {}),
    };

    const completedSubtasks = card.subtasks?.filter((s) => s.is_completed).length || 0;
    const totalSubtasks = card.subtasks?.length || 0;
    const subtaskProgress = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

    const priorityBadge = {
        urgent: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
        high: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
        medium: 'bg-sky-500/10 text-sky-400 border-sky-500/30',
        low: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
    }[card.priority || 'medium'];

    const priorityLabels: Record<string, string> = {
        urgent: 'Urgente',
        high: 'Alta',
        medium: 'Média',
        low: 'Baixa',
    };

    const formatDate = (dateStr: string): string => {
        if (!dateStr) return '';
        const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (match) {
            const [, year, month, day] = match;
            return `${day}/${month}/${year}`;
        }
        return dateStr;
    };

    const formatTimerTime = (totalSeconds: number): string => {
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    };

    const getDeadlineStatus = (dateStr: string | null) => {
        if (!dateStr) return null;
        const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!match) return null;

        const targetDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const diffDays = Math.round((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            if (isCompletedColumn) {
                return null;
            }
            return {
                label: `Expirado (${formatDate(dateStr)})`,
                className: 'text-rose-400 bg-rose-950/40 border-rose-800/60 font-semibold',
            };
        }
        if (diffDays === 0) {
            return {
                label: 'Vence hoje',
                className: 'text-amber-400 bg-amber-950/40 border-amber-800/60 font-semibold',
            };
        }
        if (diffDays === 1) {
            return {
                label: 'Vence amanhã',
                className: 'text-sky-400 bg-sky-950/40 border-sky-800/60 font-medium',
            };
        }
        if (diffDays <= 3) {
            return {
                label: `Vence em ${diffDays}d`,
                className: 'text-amber-300 bg-amber-950/30 border-amber-800/50 font-medium',
            };
        }
        return {
            label: formatDate(dateStr),
            className: 'text-slate-400 border-slate-800 bg-slate-800/40',
        };
    };

    // Cálculo do tempo gasto
    const spentMinutes = Math.round((card.time_spent_seconds || 0) / 60);
    const estimateMinutes = card.estimate_minutes || 0;
    const isOverEstimate = estimateMinutes > 0 && spentMinutes > estimateMinutes;

    const toggleSubtask = (e: React.MouseEvent, subtaskId: number) => {
        e.stopPropagation();
        router.patch(`/subtasks/${subtaskId}/toggle`, {}, {
            preserveScroll: true,
        });
    };

    // Acionar Pomodoro pelo Card:
    // Se o card já é o ativo, alterna Play/Pause.
    // Se for outro, define como ativo e dá play imediatamente!
    const handleTimerAction = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isActive) {
            togglePlay();
        } else {
            startCard(card);
        }
    };

    // Alternar presença na fila
    const handleToggleQueue = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isInQueue) {
            removeFromQueue(card.id);
        } else {
            addToQueue(card);
        }
    };

    const handleMoveCard = (e: React.MouseEvent, targetColumnId: number) => {
        e.stopPropagation();
        setIsMoveMenuOpen(false);
        router.patch(`/cards/${card.id}/move`, {
            column_id: targetColumnId,
        }, {
            preserveScroll: true,
        });
    };

    const otherColumns = (allColumns || []).filter((c) => c.id !== card.column_id);

    return (
        <div
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            onClick={() => onEdit(card)}
            className={`group relative cursor-pointer rounded-md border p-3 transition-colors duration-150 ${
                isActive
                    ? 'border-amber-500/60 bg-amber-950/15 ring-1 ring-amber-500/30'
                    : 'border-slate-800 bg-slate-900 hover:border-slate-700'
            } ${isOverlay ? 'shadow-xl ring-1 ring-amber-500/50 cursor-grabbing' : ''}`}
        >
            {/* Header: Prioridade & Etiquetas & Botão de Timer Rápido & Fila & Mover */}
            <div className="flex items-center justify-between gap-1.5 mb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[11px] uppercase font-semibold px-2 py-0.5 rounded border ${priorityBadge}`}>
                        {priorityLabels[card.priority || 'medium'] || card.priority}
                    </span>

                    {card.labels?.map((label) => (
                        <span
                            key={label.id}
                            className="text-[11px] font-medium px-2 py-0.5 rounded border border-slate-700/60 text-slate-300"
                            style={{
                                backgroundColor: `${label.color_hex}15`,
                                borderColor: `${label.color_hex}40`,
                            }}
                        >
                            {label.name}
                        </span>
                    ))}

                    {/* Indicador de Fila se não for o ativo */}
                    {isInQueue && !isActive && (
                        <span
                            onClick={handleToggleQueue}
                            className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-800/80 text-amber-400 border border-amber-500/20 hover:bg-rose-950/40 hover:text-rose-400 hover:border-rose-500/30 transition-colors"
                            title={`Posição ${queuePosition} na fila do Pomodoro. Clique para remover.`}
                        >
                            #{queuePosition} na fila
                        </span>
                    )}

                    {/* Indicador do Cartão Ativo */}
                    {isActive && (
                        <span
                            className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
                                isTicking
                                    ? 'bg-rose-500/15 text-rose-400 border-rose-500/40'
                                    : 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                            }`}
                            title={isTicking ? 'Pomodoro rodando agora!' : 'Pomodoro pausado'}
                        >
                            <Flame className="w-2.5 h-2.5 text-rose-500" />
                            <span>{formatTimerTime(timeLeft)}</span>
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    {/* Botão rápido: Mover para outra coluna */}
                    {otherColumns.length > 0 && !isOverlay && (
                        <div className="relative">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsMoveMenuOpen(!isMoveMenuOpen);
                                }}
                                className="p-1 rounded text-xs text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition-colors"
                                title="Mover para outra coluna"
                            >
                                <ArrowRightLeft className="w-3.5 h-3.5" />
                            </button>

                            {isMoveMenuOpen && (
                                <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute right-0 top-7 z-30 w-44 rounded-md border border-slate-700 bg-slate-900 py-1 shadow-2xl"
                                >
                                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-800">
                                        Mover para
                                    </div>
                                    {otherColumns.map((col) => (
                                        <button
                                            key={col.id}
                                            type="button"
                                            onClick={(e) => handleMoveCard(e, col.id)}
                                            className="flex w-full items-center gap-2 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition-colors text-left"
                                        >
                                            <span
                                                className="w-2 h-2 rounded-full shrink-0"
                                                style={{ backgroundColor: col.color || '#64748b' }}
                                            />
                                            <span className="truncate">{col.title}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Botão Adicionar/Remover da Fila */}
                    {!isOverlay && !isActive && (
                        <button
                            type="button"
                            onClick={handleToggleQueue}
                            className={`p-1 rounded text-xs transition-colors ${
                                isInQueue
                                    ? 'text-amber-400 bg-amber-500/10'
                                    : 'text-slate-500 hover:text-amber-400 hover:bg-slate-800 opacity-60 group-hover:opacity-100'
                            }`}
                            title={isInQueue ? 'Remover da fila do Pomodoro' : 'Adicionar à fila do Pomodoro'}
                        >
                            {isInQueue ? (
                                <ListCheck className="w-3.5 h-3.5" />
                            ) : (
                                <ListPlus className="w-3.5 h-3.5" />
                            )}
                        </button>
                    )}

                    {/* Botão ACIONAR POMODORO DIRETO PELO CARD */}
                    {!isOverlay && (
                        <button
                            type="button"
                            onClick={handleTimerAction}
                            className={`p-1.5 rounded-sm text-xs font-semibold flex items-center gap-1 transition-all ${
                                isActive
                                    ? isTicking
                                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 hover:bg-rose-500/30'
                                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/40 hover:bg-amber-500/30'
                                    : 'text-slate-400 hover:text-rose-400 hover:bg-slate-800'
                            }`}
                            title={
                                isActive
                                    ? isTicking
                                        ? 'Pausar Pomodoro nesta tarefa'
                                        : 'Retomar Pomodoro nesta tarefa'
                                    : 'Iniciar foco Pomodoro agora'
                            }
                        >
                            {isActive ? (
                                isTicking ? (
                                    <Pause className="w-3.5 h-3.5" />
                                ) : (
                                    <Play className="w-3.5 h-3.5" />
                                )
                            ) : (
                                <Flame className="w-3.5 h-3.5" />
                            )}
                        </button>
                    )}
                </div>
            </div>

            {/* Título com presença nítida */}
            <h4 className="text-[14.5px] font-medium text-slate-100 leading-snug group-hover:text-white transition-colors">
                {card.title}
            </h4>

            {/* Descrição resumida */}
            {card.description && (
                <p className="mt-1 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {card.description}
                </p>
            )}

            {/* Subtarefas */}
            {totalSubtasks > 0 && (
                <div className="mt-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="flex items-center gap-1 font-mono">
                            <CheckSquare className="w-3.5 h-3.5 text-slate-500" />
                            {completedSubtasks}/{totalSubtasks}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">{subtaskProgress}%</span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                            className="h-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${subtaskProgress}%` }}
                        />
                    </div>

                    {/* Preview das subtarefas com clique direto */}
                    <div className="pt-1 space-y-0.5">
                        {card.subtasks.slice(0, 3).map((st) => (
                            <div
                                key={st.id}
                                onClick={(e) => toggleSubtask(e, st.id)}
                                className="flex items-center gap-2 text-xs py-0.5 text-slate-400 hover:text-slate-200"
                            >
                                <input
                                    type="checkbox"
                                    checked={st.is_completed}
                                    readOnly
                                    className="rounded-xs border-slate-700 bg-slate-800 text-emerald-500 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
                                />
                                <span className={`truncate ${st.is_completed ? 'line-through text-slate-500' : ''}`}>
                                    {st.title}
                                </span>
                            </div>
                        ))}
                        {card.subtasks.length > 3 && (
                            <div className="text-[10px] text-slate-500 font-mono pl-5">
                                + {card.subtasks.length - 3} mais subtarefas
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Footer: Data de Entrega & Relação Tempo Gasto / Estimativa */}
            {(() => {
                const deadlineStatus = card.due_date ? getDeadlineStatus(card.due_date) : null;
                const hasTimeTracking = estimateMinutes > 0 || spentMinutes > 0;
                if (!deadlineStatus && !hasTimeTracking) return null;

                return (
                    <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                        <div className="flex items-center gap-2">
                            {deadlineStatus && (
                                <span className={`inline-flex items-center gap-1 font-mono text-[10.5px] px-1.5 py-0.5 rounded border ${deadlineStatus.className}`}>
                                    <Calendar className="w-3 h-3" />
                                    {deadlineStatus.label}
                                </span>
                            )}
                        </div>

                        {/* Tempo Gasto / Estimativa */}
                        {hasTimeTracking && (
                            <span
                                className={`flex items-center gap-1 font-mono text-[11px] px-1.5 py-0.5 rounded border ${
                                    isOverEstimate
                                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                                        : 'bg-slate-800/80 border-slate-700/50 text-slate-300'
                                }`}
                                title={`Tempo gasto: ${spentMinutes}m | Estimativa: ${estimateMinutes}m`}
                            >
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{spentMinutes}m</span>
                                {estimateMinutes > 0 && (
                                    <span className="text-slate-500">/ {estimateMinutes}m</span>
                                )}
                            </span>
                        )}
                    </div>
                );
            })()}
        </div>
    );
};
