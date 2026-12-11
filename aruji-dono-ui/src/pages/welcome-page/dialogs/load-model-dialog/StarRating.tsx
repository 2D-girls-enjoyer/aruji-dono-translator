import { Component, For } from "solid-js";

export interface StarRatingProps {
  value: number;
  max?: number;
}

const StarRating: Component<StarRatingProps> = (props) => {
  const max = () => props.max ?? 5;
  return (
    <div class="flex gap-[3px]">
      <For each={Array.from({ length: max() })}>
        {(_, i) => (
          <svg
            width="10"
            height="10"
            viewBox="0 0 10 10"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <polygon
              points="5,0.5 6.18,3.64 9.51,3.9 7.07,5.97 7.86,9.17 5,7.4 2.14,9.17 2.93,5.97 0.49,3.9 3.82,3.64"
              fill={i() < props.value ? "var(--gold)" : "transparent"}
              stroke={i() < props.value ? "var(--gold)" : "var(--gold-dim)"}
              stroke-width="0.5"
            />
          </svg>
        )}
      </For>
    </div>
  );
};

export default StarRating;