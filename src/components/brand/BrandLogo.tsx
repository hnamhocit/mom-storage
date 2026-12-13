import markUrl from '../../assets/brand/brand-mark.svg'
import { brandName } from '../../theme/brand'
import styles from './BrandLogo.module.css'

type BrandLogoProps = {
  layout?: 'horizontal' | 'stacked'
  compact?: boolean
  className?: string
}

export function BrandLogo({ layout = 'horizontal', compact = false, className }: BrandLogoProps) {
  return (
    <span className={[styles.logo, layout === 'stacked' ? styles.stacked : '', compact ? styles.compact : '', className ?? ''].filter(Boolean).join(' ')}>
      <img className={styles.mark} src={markUrl} alt="" aria-hidden="true" />
      <span className={styles.name}>{brandName}</span>
    </span>
  )
}

export function BrandSymbol({ size = 56, className }: { size?: number; className?: string }) {
  return <img src={markUrl} alt="Biểu tượng Kho của mẹ: quyển sổ có dấu trang và trái tim" width={size} height={size} className={className} />
}

