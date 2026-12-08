import * as Switch from '@radix-ui/react-switch';

interface PaperSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  'aria-label': string;
}

export function PaperSwitch({
  checked,
  onCheckedChange,
  'aria-label': ariaLabel,
}: PaperSwitchProps) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={ariaLabel}
      className={`w-11 h-6 rounded-full border border-[#D4CCC0] p-0.5 transition-colors flex items-center cursor-pointer ${
        checked ? 'bg-[#3B5B9E]' : 'bg-[#E5E0D7]'
      }`}
    >
      <Switch.Thumb
        className={`block w-4 h-4 rounded-full transition-transform ${
          checked ? 'translate-x-5 bg-[#FFFDF9]' : 'translate-x-0 bg-[#857D73]'
        }`}
      />
    </Switch.Root>
  );
}
