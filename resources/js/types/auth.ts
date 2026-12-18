/** Administrateur connecté au back-office (voir HandleInertiaRequests::share). */
export type User = {
    id: number;
    pseudo: string;
    name: string | null;
    email: string;
    is_super_admin: boolean;
};

export type Auth = {
    user: User | null;
};

/** Pagination renvoyée par AdminController::paginated(). */
export type Paginated<T> = {
    data: T[];
    meta: { page: number; last_page: number; total: number; per_page: number };
};

export type Option = { id: string; label: string; color?: string };
