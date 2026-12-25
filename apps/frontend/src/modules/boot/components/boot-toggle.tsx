import { Switch } from '@/components/aui/switch';

export interface BootToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  className?: string;
}

export function BootToggle({ checked, onChange, className }: BootToggleProps) {
  // aui Switch 自带 label 槽（点击文本即切换）；事件改为原生 change（e.target.checked）
  return (
    <Switch
      id="boot-skip-toggle"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      label="下次启动时跳过此页"
      className={`text-xs text-muted-foreground cursor-pointer ${className ?? ''}`}
    />
  );
}

export default BootToggle;
