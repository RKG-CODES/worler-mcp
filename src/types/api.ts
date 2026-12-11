export type UserRole = "user" | "worker";

export interface WorkerPanel {
  id: number;
  category: string;
  serviceAreas: string[];
  basePrice: number | null;
  isNegotiable: boolean;
  workerName: string;
  workerTrustScore?: number;
}

export interface Appointment {
  id: number;
  panelId: number;
  category: string;
  status: string;
  agreedPrice: number | null;
  problemDescription: string | null;
  createdAt: string;
}

export interface WorkerPanelResponse {
  success: boolean;
  panels: WorkerPanel[];
}

export interface AppointmentResponse {
  success: boolean;
  appointments: Appointment[];
}

export interface AuthenticatedMcpUser {
  userId: number;
  role: UserRole;
}
