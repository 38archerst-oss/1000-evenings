import {VStack} from '@astryxdesign/core/VStack';
import {EmptyState} from '@astryxdesign/core/EmptyState';

/** A screen that arrives in a later build phase. */
export function Placeholder({title, description}: {title: string; description: string}) {
  return (
    <VStack paddingBlockStart={10}>
      <EmptyState title={title} description={description} headingLevel={2} />
    </VStack>
  );
}
