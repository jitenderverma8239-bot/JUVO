import { PreviewKind } from '../../shared/components/product-preview/product-preview';

export interface StudioProject {
  kind: PreviewKind;
  slug: string;
  title: string;
  category: string;
  description: string;
  detail: string;
}

export const studioProjects: readonly StudioProject[] = [
  { kind: 'workspace', slug: 'juvos-studio', title: 'JUVOS Studio', category: 'Web design', description: 'Digital, made to move you forward.', detail: 'A web design and development concept covering strategy, design and build.' },
  { kind: 'finance', slug: 'finance-interface', title: 'Finance interface', category: 'Product design', description: 'Clarity for every rupee.', detail: 'A finance dashboard concept focused on clear data and accessible interactions.' },
  { kind: 'learning', slug: 'learning-experience', title: 'Learning experience', category: 'Education', description: 'Learning that feels human.', detail: 'A learning platform concept exploring brand and web experience.' },
];
