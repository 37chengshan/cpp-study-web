import { createLoadableComponent } from '../../utils/loadableComponent';

const loadPanels = () => import('./TracerPanels');

export const { Component: TracerHubPanel, preload: preloadTracerHub } = createLoadableComponent(() =>
  loadPanels().then((module) => module.TracerHubPanel),
);

export const { Component: EmbeddedTracers } = createLoadableComponent(() =>
  loadPanels().then((module) => module.EmbeddedTracers),
);
