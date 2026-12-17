export interface Subtask {
    id: number;
    card_id: number;
    title: string;
    is_completed: boolean;
    order_position: number;
}

export interface Label {
    id: number;
    board_id: number;
    name: string;
    color_hex: string;
}

export interface TimeEntry {
    id: number;
    card_id: number;
    user_id: number;
    duration_seconds: number;
    started_at: string;
    ended_at: string;
}

export interface Card {
    id: number;
    column_id: number;
    title: string;
    description: string | null;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    color: string | null;
    order_position: number;
    due_date: string | null;
    estimate_minutes: number | null;
    completed_at?: string | null;
    archived_at?: string | null;
    time_spent_seconds?: number;
    column?: {
        id: number;
        title: string;
        color: string | null;
    };
    subtasks: Subtask[];
    labels: Label[];
}

export interface Column {
    id: number;
    board_id: number;
    title: string;
    wip_limit: number | null;
    order_position: number;
    color: string | null;
    cards: Card[];
}

export interface Board {
    id: number;
    user_id: number;
    title: string;
    description: string | null;
    color_theme: string;
    auto_archive_days?: number | null;
    columns: Column[];
    labels: Label[];
}
