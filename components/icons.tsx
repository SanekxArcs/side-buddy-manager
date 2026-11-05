import { useId, type SVGProps } from 'react';

/** Lucide-style frame: 24-unit grid, 2-unit round strokes, current colour. */
function Frame(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    />
  );
}

/** A browser tab strip with an arrow going down: the tab leaves Chrome and lands in the tree. */
export function TabDown(props: SVGProps<SVGSVGElement>) {
  return (
    <Frame {...props}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M2 9h20" />
      <path d="M8 4v5" />
      <path d="M12 12v5" />
      <path d="m9.5 14.5 2.5 2.5 2.5-2.5" />
    </Frame>
  );
}

/**
 * A filled folder with the down arrow cut out of it (transparent), so it reads as "put the
 * open tabs away into this folder" and stands apart from the outlined folder-up.
 */
export function FolderDownFilled(props: SVGProps<SVGSVGElement>) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="white" />
          <g stroke="black" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 10v6" />
            <path d="m15 13-3 3-3-3" />
          </g>
        </mask>
      </defs>
      <path
        d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"
        fill="currentColor"
        mask={`url(#${id})`}
      />
    </svg>
  );
}
