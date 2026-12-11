import { Component, createEffect, createSignal, on } from "solid-js";
import { open } from "@tauri-apps/plugin-dialog";
import { dirname } from "@tauri-apps/api/path";
import SimpleButton from "../commom/SimpleButton";
import InputBar from "../inputs/InputBar";

interface ExeFolderPickerProps {
  initialPath?: string;
  onChange: (folderPath: string, exePath: string) => void;
  label?: string;
  dialogTitle?: string;
  buttonText?: string;
}

const ExeFolderPicker: Component<ExeFolderPickerProps> = (props) => {
  const [path, setPath] = createSignal(props.initialPath ?? "");

  createEffect(
    on(
      () => props.initialPath,
      (value) => setPath(value ?? ""),
      { defer: true }
    )
  );

  const handlePick = async () => {
    const selected = await open({
      multiple: false,
      directory: false,
      title: props.dialogTitle ?? "Select the game .exe",
      filters: [{ name: "Executable", extensions: ["exe"] }],
      defaultPath: path() || undefined,
    });

    if (!selected || Array.isArray(selected)) return;

    const folder = await dirname(selected);
    setPath(folder);
    props.onChange(folder, selected);
  };

  return (
    <div class="flex flex-col gap-1.5">
      <span class="text-xs" style={{ color: "var(--gold)" }}>
        {props.label ?? "Folder path containing game .exe"}
      </span>

      <div class="flex items-stretch gap-3">
        <div class="flex-1 h-10">
          <InputBar
            value={path}
            setValue={() => path()}
            placeholder="No folder selected"
            readOnly
          />
        </div>

        <div class="w-40 h-10">
          <SimpleButton
            onClick={handlePick}
            color="var(--gold-glow)"
            borderColor="var(--gold)"
            textColor="var(--gold)"
            cursor="pointer"
            textSize="0.875rem"
          >
            {props.buttonText ?? "Pick .exe location"}
          </SimpleButton>
        </div>
      </div>
    </div>
  );
};

export default ExeFolderPicker;