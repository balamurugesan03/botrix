import { Logo3D, Word3D } from './Brand3D';

export const BRAND_NAME = 'BOTRIX';

// 3D spinning coin mark + 3D wordmark. `subtitle` is optional (e.g. "Trading Platform" / "Admin Panel").
export default function BrandLogo({ size = 40, subtitle, nameSize = 17, onClick }) {
  return (
    <div
      className="bx-brand"
      onClick={onClick}
      style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: onClick ? 'pointer' : 'default', minWidth: 0 }}
    >
      <Logo3D size={size} />
      <div style={{ lineHeight: 1.1, minWidth: 0 }}>
        <Word3D text={BRAND_NAME} fontSize={nameSize} />
        {subtitle && <div style={{ fontSize: 11.5, color: '#999', marginTop: 2, whiteSpace: 'nowrap' }}>{subtitle}</div>}
      </div>
    </div>
  );
}
