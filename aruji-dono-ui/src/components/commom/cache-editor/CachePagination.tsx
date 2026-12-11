import { Component, createSignal, createEffect } from "solid-js";
import SimpleButton from "../SimpleButton";
import InputBar from "../../inputs/InputBar";


export interface CachePaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const CachePagination: Component<CachePaginationProps> = (props) => {
  const [inputValue, setInputValue] = createSignal(String(props.page));

  createEffect(() => setInputValue(String(props.page)));

  const commitInput = () => {
    const parsed = parseInt(inputValue(), 10);
    if (!isNaN(parsed)) props.onPageChange(parsed);
    else setInputValue(String(props.page));
  };

  return (
    <div class="flex items-center justify-center gap-3 h-8">
      <div class="w-8 h-full">
        <SimpleButton
          onClick={() => props.onPageChange(props.page - 1)}
          disabled={props.page <= 1}
          color="var(--bg-card)"
          borderColor="var(--gold-line)"
          textColor="var(--gold)"
          cursor={props.page <= 1 ? "default" : "pointer"}
        >
          <div
            class="i-ph-arrow-left-bold w-3 h-3"
            style={{ opacity: props.page <= 1 ? 0.4 : 1 }}
          ></div>
        </SimpleButton>
      </div>

      <div class="w-14 h-full overflow-hidden">
        <InputBar
          value={inputValue}
          setValue={setInputValue}
          onKeyDown={(e) => e.key === "Enter" && commitInput()}
          type="number"
        />
      </div>

      <span style={{ color: "var(--text-hint)" }}>/ {props.totalPages}</span>

      <div class="w-8 h-full">
        <SimpleButton
          onClick={() => props.onPageChange(props.page + 1)}
          disabled={props.page >= props.totalPages}
          color="var(--bg-card)"
          borderColor="var(--gold-line)"
          textColor="var(--gold)"
          cursor={props.page >= props.totalPages ? "default" : "pointer"}
        >
          <div
            class="i-ph-arrow-right-bold w-3 h-3"
            style={{ opacity: props.page >= props.totalPages ? 0.4 : 1 }}
          ></div>
        </SimpleButton>
      </div>
    </div>
  );
};

export default CachePagination;