import { Component } from "solid-js";
import StarRating from "./StarRating";

interface MetricRowProps {
  label: string;
  starRatingValue?: number;
  textValue?: string;
  invertColor?: boolean;
}

const MetricRow: Component<MetricRowProps> = (props) => (
  <div class="flex items-baseline flex-wrap gap-1.5 align-middle">
    <span
      class="
      text-(--text-muted) 
      text-[0.7rem] 
      font-600 
      tracking-widest 
      whitespace-nowrap"
    >
      {props.label}
    </span>
      {props.starRatingValue && 
        <div class={props.invertColor && props.starRatingValue >= 4 ? "opacity-[0.85]" : "opacity-100"}>
          <StarRating value={props.starRatingValue} />
        </div> 
      }
      
      {props.textValue && 
        <div>
          <p class="
            tracking-[0.18rem]
            font-700 
            text-[0.75rem] 
            text-[var(--gold-dim)]"
          >
            {props.textValue}
          </p>
        </div> 
      }    
  </div>
);
export default MetricRow;