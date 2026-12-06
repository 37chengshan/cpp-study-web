import { useRef } from 'react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { gsap, useGsapContext } from '../../utils/gsapMotion';

type ObjectPose = { x: number; y: number; text: string; opacity: string | null; rotation: number | null };

export function useLabMotion(step: string | number, error = false) {
  const scope = useRef<HTMLDivElement>(null);
  const previousPoses = useRef(new Map<string, ObjectPose>());
  useGsapContext(scope, (root, _context, reduced) => {
    const prior = previousPoses.current;
    const next = new Map<string, ObjectPose>();
    previousPoses.current = next;
    const objects = Array.from(root.querySelectorAll<SVGGraphicsElement | HTMLElement>('[data-lab-object]'), (element) => {
      const key = element.getAttribute('data-lab-object') ?? '';
      const box = element instanceof SVGElement ? (element as SVGGraphicsElement).getBBox() : element.getBoundingClientRect();
      const rawRotation = element.getAttribute('data-lab-rotation');
      const isCenteredSvg = element instanceof SVGElement && (element.getAttribute('text-anchor') === 'middle' || getComputedStyle(element).textAnchor === 'middle');
      const poseX = isCenteredSvg ? box.x + box.width / 2 : box.x;
      const poseY = isCenteredSvg ? box.y + box.height / 2 : box.y;
      const pose = { x: poseX, y: poseY, text: element.textContent ?? '', opacity: element.getAttribute('opacity'), rotation: rawRotation === null ? null : Number(rawRotation) };
      next.set(key, pose);
      return { element, pose, from: prior.get(key) };
    });
    if (reduced || !prior.size) return;
    const links = Array.from(root.querySelectorAll<SVGPathElement>('path[data-lab-link]'),
      (link) => ({ link, length: link.getTotalLength() }));

    objects.forEach(({ element, pose, from }) => {
      if (pose.rotation !== null) {
        if (from?.rotation !== null && from?.rotation !== undefined && from.rotation !== pose.rotation) {
          gsap.fromTo(element, { rotation: from.rotation - pose.rotation }, { rotation: 0, transformOrigin: '0% 50%', duration: 0.35, ease: 'power2.out', clearProps: 'transform' });
        }
        return;
      }
      if (!from) {
        gsap.from(element, { y: -12, opacity: 0, duration: 0.38, ease: 'power2.out', clearProps: 'opacity,transform' });
      } else if (from.opacity !== pose.opacity && pose.opacity === '0.22') {
        gsap.fromTo(element, { opacity: 1 }, { scale: 0.76, y: 12, opacity: 0.22, transformOrigin: 'center', duration: 0.38, clearProps: 'opacity,transform' });
      } else if (Math.abs(from.x - pose.x) > 0.5 || Math.abs(from.y - pose.y) > 0.5) {
        const x = from.x - pose.x;
        const y = from.y - pose.y;
        if (element.hasAttribute('data-lab-arc')) {
          gsap.fromTo(element, { x, y }, {
            keyframes: [{ x: x / 2 - 20, y: y / 2, duration: 0.22 }, { x: 0, y: 0, duration: 0.25 }],
            ease: 'sine.inOut', clearProps: 'transform',
          });
        } else {
          gsap.fromTo(element, { x, y }, { x: 0, y: 0, duration: 0.46, ease: 'power2.inOut', clearProps: 'transform' });
        }
      } else if (from.text !== pose.text) {
        gsap.from(element, { scale: 1.04, opacity: 0.58, transformOrigin: 'center', duration: 0.4, clearProps: 'opacity,transform' });
      }
    });
    links.forEach(({ link, length }) => {
      if (!length) return;
      gsap.fromTo(link, { strokeDasharray: length, strokeDashoffset: length }, {
        strokeDashoffset: 0, duration: 0.44, ease: 'power2.out', clearProps: 'strokeDasharray,strokeDashoffset',
      });
    });
    if (error) {
      gsap.from(root.querySelectorAll('[data-lab-detached]'), { y: -14, opacity: 0.45, duration: 0.4, ease: 'power2.out', clearProps: 'transform,opacity' });
      gsap.fromTo(root.querySelectorAll('[data-lab-warning], .lab-caption.is-err'), { x: -4 }, {
        keyframes: [{ x: 4 }, { x: -3 }, { x: 2 }, { x: 0 }], duration: 0.32, clearProps: 'transform',
      });
    }
  }, [step, error]);
  return scope;
}

export function LabArrowMarker({ id, fill = 'var(--accent)' }: { id: string; fill?: string }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 8 5 L 0 9 z" fill={fill} />
    </marker>
  );
}

export function LabMorphLink({ d, ...props }: ComponentPropsWithoutRef<'path'> & { d: string }) {
  const path = useRef<SVGPathElement>(null);
  const previous = useRef(d);
  useGsapContext(path, (element, context, reduced) => {
    const from = previous.current;
    previous.current = d;
    element.setAttribute('d', d);
    if (reduced || from === d) return;
    const progress = { value: 0 };
    const interpolate = gsap.utils.interpolate(from, d);
    const update = () => element.setAttribute('d', interpolate(progress.value));
    update();
    gsap.to(progress, { value: 1, duration: 0.45, ease: 'power2.inOut', onUpdate: update });
    context.add(() => () => element.setAttribute('d', d));
  }, [d]);
  return <path {...props} ref={path} d={d} />;
}

export function LabFlight({ route, children, animationKey, duration = 0.65 }: {
  route: string;
  children: ReactNode;
  animationKey: string | number;
  duration?: number;
}) {
  const group = useRef<SVGGElement>(null);
  const guide = useRef<SVGPathElement>(null);
  const sprite = useRef<SVGGElement>(null);
  useGsapContext(group, (_scope, _context, reduced) => {
    if (reduced || !guide.current || !sprite.current) return;
    const path = guide.current;
    const target = sprite.current;
    const length = path.getTotalLength();
    const position = { fraction: 0 };
    const setX = gsap.quickSetter(target, 'x', 'px');
    const setY = gsap.quickSetter(target, 'y', 'px');
    const update = () => {
      const point = path.getPointAtLength(length * position.fraction);
      setX(point.x);
      setY(point.y);
    };
    update();
    const timeline = gsap.timeline();
    timeline.fromTo(target, { opacity: 0 }, { opacity: 1, duration: 0.09 }, 0);
    timeline.to(position, { fraction: 1, duration, onUpdate: update, ease: 'power1.inOut' }, 0);
    timeline.to(target, { opacity: 0, duration: 0.14 });
  }, [route, animationKey, duration]);
  return (
    <g ref={group} aria-hidden="true" pointerEvents="none">
      <path ref={guide} d={route} fill="none" stroke="none" />
      <g ref={sprite} style={{ opacity: 0 }}>{children}</g>
    </g>
  );
}
