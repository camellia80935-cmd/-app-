import { NotchToaster, toast } from 'notch-toast';

export { toast };

export function NotchToastHost() {
  return (
    <div className="relative z-50">
      <NotchToaster position="bottom-center" mode="floating" animation="smooth" />
    </div>
  );
}
