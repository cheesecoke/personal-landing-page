// Tier 2: layout and structure (AppShell, SiteNav, Thread, ...). One folder per component, story beside it.
export { Cluster, type ClusterProps } from './Cluster/Cluster';
export { Container, type ContainerProps, type ContainerWidth } from './Container/Container';
export {
  GoDeeper,
  type GoDeeperArtifact,
  type GoDeeperItem,
  type GoDeeperProps,
} from './GoDeeper/GoDeeper';
export { Grid, type GridMin, type GridProps } from './Grid/Grid';
export {
  HandoffFooter,
  type HandoffFooterProps,
  type HandoffFooterSpace,
  type HandoffFooterVariant,
} from './HandoffFooter/HandoffFooter';
export type { Align, Gap, Justify } from './internal/gap';
export type { LinkComponent, SiteLink } from './internal/link';
export { NextStepHint, type NextStepHintProps } from './NextStepHint/NextStepHint';
export {
  PageHeader,
  type PageHeaderLayout,
  type PageHeaderMeasure,
  type PageHeaderProps,
} from './PageHeader/PageHeader';
export {
  Section,
  type SectionMeasure,
  type SectionProps,
  type SectionSpace,
} from './Section/Section';
export {
  SiteFooter,
  type SiteFooterLastUpdate,
  type SiteFooterProps,
} from './SiteFooter/SiteFooter';
export {
  NavTimeline,
  SiteNav,
  type NavTimelineProps,
  type SiteNavItem,
  type SiteNavProps,
  type SiteNavSound,
} from './SiteNav/SiteNav';
export type { SiteNavMenuLabels } from './SiteNav/SiteNavMenu';
export { timelineX, useNavTimeline, type NavTimelineState } from './SiteNav/useNavTimeline';
export {
  SplitLayout,
  type SplitAlign,
  type SplitColumns,
  type SplitGap,
  type SplitLayoutProps,
  type SplitStackGap,
} from './SplitLayout/SplitLayout';
export { Stack, type StackProps } from './Stack/Stack';
export {
  ACTIVATION_LINE,
  activeNode,
  fillScale,
  fillTarget,
  isAtEnd,
  nodeState,
  readerPosition,
  type ThreadNodeState,
  type ThreadRail,
  type ThreadView,
} from './Thread/readerPosition';
export {
  Thread,
  ThreadColumn,
  ThreadNode,
  ThreadScope,
  ThreadSection,
  type ThreadColumnProps,
  type ThreadNodeProps,
  type ThreadPlacement,
  type ThreadProps,
  type ThreadScopeProps,
  type ThreadSectionProps,
} from './Thread/Thread';
export { useThreadProgress, type ThreadProgressOptions } from './Thread/useThreadProgress';
