// Public API of features/svc-wizard: the wizard «Οδηγός υπηρεσιών» (PB.3a). Import from here only.
// The page «Υπηρεσίες» loads `ServiceWizard` on demand and gives it the editor of one service (features/duty-blocks).
export { ServiceWizard, type ServiceWizardProps } from './ui/ServiceWizard';
export type { EditorProps } from './ui/StageServices';
