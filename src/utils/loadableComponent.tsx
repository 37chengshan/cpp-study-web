import { lazy, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { ChunkLoadFailure, useChunkFailureScope } from '../components/common/ChunkErrorBoundary';

export function createLoadableComponent<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
) {
  let resolved: ComponentType<Props> | undefined;
  let loading: Promise<ComponentType<Props>> | undefined;
  const loadOnce = () => loading ??= Promise.resolve().then(load).then((component) => {
    resolved = component;
    return component;
  }, (error: unknown) => {
    loading = undefined;
    nextAttempt = createLazy();
    throw error;
  });

  type LazyProps = { componentProps: Props };
  function createLazy(): LazyExoticComponent<ComponentType<LazyProps>> {
    return lazy(() => loadOnce().then(
      (Loaded) => ({ default: ({ componentProps }: LazyProps) => <Loaded {...componentProps} /> }),
      (error: unknown) => ({ default: () => <ChunkLoadFailure error={error} /> }),
    ));
  }

  let nextAttempt = createLazy();
  const attemptsByScope = new WeakMap<object, typeof nextAttempt>();

  function Component(props: Props) {
    const scope = useChunkFailureScope()?.loadScope ?? props;
    // A preloaded component can commit immediately, including inside a view transition snapshot.
    const [Loaded] = useState(() => resolved);
    if (Loaded) return <Loaded {...props} />;
    // Suspended children may render from scratch. Keep the failed attempt for the same boundary
    // so it shows the error, while a reset or remount can use the next attempt.
    const Attempt = attemptsByScope.get(scope) ?? nextAttempt;
    attemptsByScope.set(scope, Attempt);
    return <Attempt componentProps={props} />;
  }

  return { Component, preload: loadOnce, isReady: () => resolved !== undefined };
}
