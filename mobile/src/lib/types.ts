export interface Me {
  id: string; name: string; email: string; role: string;
  weekly_target_hours: number; avatar_url: string | null;
}
export interface Break { id: string; start_at: string; end_at: string | null }
export interface Shift { id: string; planned_start: string; planned_end: string; location: string }
export interface Entry {
  id: string; clock_in: string; clock_out: string | null; day: string;
  status: 'pending' | 'approved' | 'corrected'; correction_note: string | null;
  breaks: Break[]; shift: Shift | null;
  workedMinutes: number; breakMinutes: number; deductedMinutes: number; overtimeMinutes: number;
  requiredBreakMinutes: number; breakWarning: boolean; late: boolean;
}
export interface Page<T> { items: T[]; total: number; page: number; limit: number }
export interface Rule { id: string; min_work_minutes: number; required_break_minutes: number }
