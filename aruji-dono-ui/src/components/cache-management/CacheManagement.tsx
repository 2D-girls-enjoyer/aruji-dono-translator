import { createSignal, createMemo, For, Show, Component } from "solid-js";
import InputBar from "../inputs/InputBar";
import SimpleButton from "../commom/SimpleButton";
import CacheItemRow from "./CacheItemRow";
import { serverStore } from "../../store/serverStore";
import cacheProcess from "../../process/cacheProcess";

export interface CacheManagementHandle {
  clearSelection: () => void;
}

interface CacheManagementProps {
  textSize: string;
  iconsSize: string;
  handleSelectedChange: (cache?: string) => void;
  ref?: (handle: CacheManagementHandle) => void;
}

const CacheManagement: Component<CacheManagementProps> = (props) => {
  const [query, setQuery] = createSignal("");
  const [newName, setNewName] = createSignal("");
  const [creating, setCreating] = createSignal(false);

  const [createHovered, setCreateHovered] = createSignal(false);
  const [addHovered, setAddHovered] = createSignal(false);
  const [cancelHovered, setCancelHovered] = createSignal(false);

  const [selectedCache, setSelectedCache] = createSignal<string | undefined>(undefined);

  const createBtnBorder = () => {
    return createHovered() ? "var(--gold-dim)" : "var(--gold-line)";
  }
  const createBtnColor = () => {
    return createHovered() ? "var(--bg-hover)" : "transparent";
  }

  const addBtnColor = () => {
    return addHovered() ? "var(--gold)" : "var(--gold-dim)";
  }
  const addBtnTextColor = () => {
    return addHovered() ? "var(--text-darkened)" : "var(--gold)";
  }

  const cancelBtnBorder = () => {
    return cancelHovered() ? "var(--gold-dim)" : "var(--gold-line)";
  }
  const cancelBtnColor = () => {
    return cancelHovered() ? "var(--bg-hover)" : "transparent";
  }

  const filtered = createMemo(() => {
    const availableCaches = serverStore.availableCaches;

    if (!availableCaches) {
      return [];
    }
    
    const q = query().toLowerCase().trim();
    
    return q
      ? availableCaches.filter((i) => i.toLowerCase().includes(q))
      : availableCaches;
  });

  async function handleCreate() {
    const name = newName().trim();

    if (!name) return;
    
    await cacheProcess.createCache(name);
    
    setNewName("");
    setCreating(false);
  }

  function cancelCreate() {
    setCreating(false);
    setNewName("");
  }

  async function handleDelete(name: string) {
    if (selectedCache() === name) {
      handleSelection(undefined);
    }
    
    await cacheProcess.deleteCache(name);
  }

  function handleSelection(name?: string) {
    if (selectedCache() === name) {
      return;
    }
    
    setSelectedCache(name);
    props.handleSelectedChange(name);
  }

  function clearSelection() {
    handleSelection(undefined);
  }
  
  props.ref?.({ clearSelection });

  return (
    <div class="
      w-full 
      max-w-3xl 
      mx-auto 
      px-6 
      py-8 
      flex 
      flex-col 
      gap-4 
      h-full 
      min-h-0"
    >
      <div class="
        flex
        items-center
        gap-2
        h-[2.5rem]"
      >
        <div class="flex-[5] h-full">
          <InputBar 
            value={query}
            setValue={setQuery}
            placeholder="Search…"
            icon="i-ph-magnifying-glass-bold"
            iconSize={props.iconsSize}
            textSize={props.textSize}
            type="text" />
        </div>

        <Show when={!creating()}>
          <div class="flex-[1] h-full font-yusei">
            <SimpleButton
              onClick={() => {setCreating(true); setCreateHovered(false)}}
              onMouseEnter={() => setCreateHovered(true)}
              onMouseLeave={() => setCreateHovered(false)}
              borderColor={createBtnBorder()}
              cursor="pointer"
              color={createBtnColor()}
              textColor="var(--gold)"
            >
              <span class="
                i-ph-plus-circle-bold 
                w-5 
                h-5 
                text-[(--gold)]"
              ></span>
              <span 
                class="font-yusei"
                style={{"font-size": props.textSize}}
              >
                New
              </span>
            </SimpleButton> 
          </div>      
        </Show>
      </div>

      <Show when={creating()}>
        <div class="flex gap-2 h-[2.5rem]">
          <div class="flex-[6]">
            <InputBar
              value={newName}
              setValue={setNewName}
              placeholder="Cache name…"
              type="text"
              textSize={props.textSize}
              onKeyDown={async (e) => {
                if (e.key === "Enter") await handleCreate();
                if (e.key === "Escape") cancelCreate();
              }}
            />
          </div>
          
          <div class="flex-[1]">
            <SimpleButton
              onClick={handleCreate}
              onMouseEnter={() => setAddHovered(true)}
              onMouseLeave={() => setAddHovered(false)}
              borderColor="var(--gold)"
              cursor="pointer"
              color={addBtnColor()}
              textColor={addBtnTextColor()}
              textSize={props.textSize}
            >
              <span class="font-yusei">Add</span>
            </SimpleButton>
          </div>
          <div class="flex-[1]">
            <SimpleButton
              onClick={cancelCreate}
              onMouseEnter={() => setCancelHovered(true)}
              onMouseLeave={() => setCancelHovered(false)}
              borderColor={cancelBtnBorder()}
              cursor="pointer"
              color={cancelBtnColor()}
              textColor="var(--gold)"
              textSize={props.textSize}
            >
              <span class="font-yusei">Cancel</span>
            </SimpleButton>
          </div>
        </div>
      </Show>

      <div class="
        flex
        flex-col 
        gap-1 
        flex-[1] 
        overflow-y-auto 
        pr-1"
      >
        <Show
          when={filtered().length > 0}
          fallback={
            <div class="
              py-10 
              px-4 
              rounded-lg 
              text-center 
              text-[0.8rem] 
              tracking-wide 
              text-[var(--text-hint)] 
              border 
              border-dashed
              border-[var(--gold-line)]"
            >
              {query()
                ? `No results for "${query()}"`
                : "No caches yet — create one above"}
            </div>
          }
        >
          <For each={filtered()}>
            {(item) => (
              <CacheItemRow 
                onSelect={() => handleSelection(item)}
                isSelected={selectedCache() === item}
                onDeleteClick={() => handleDelete(item)}
                itemName={item} 
                textSize={props.textSize}
                iconSize={props.iconsSize}
              />
            )}
          </For>
        </Show>
      </div>      
    </div>
  );
}

export default CacheManagement;