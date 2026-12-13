import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Alert, ConfigProvider } from "antd";
import { BookOpen, FolderOpen, Footprints, PawPrint, Backpack, Users, ScrollText } from "lucide-react";
import { originalFor, problem, roles } from "./save/names";
import { openSave, storeNickname } from "./save/save";
import type { NameKey, Names, NumberEntries, Role, Sample } from "./save/types";
import { Header } from "./components/Header";
import { Team } from "./sections/Team";
import { Preview } from "./components/Preview";
import { Inventory } from "./sections/Inventory";
import { Records } from "./sections/Records";
import { Members } from "./sections/Members";
import { Missions } from "./sections/Missions";
import { InvalidFields } from "./components/Fields";
import { Modal } from "./components/modals/Modal";
import { ProgressModal } from "./components/modals/ProgressModal";
import { ConvertModal } from "./components/modals/ConvertModal";
import "./styles/editor.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((registration) => {
    const checkForUpdates = () => {
      if (navigator.onLine && !registration.installing) registration.update();
    };
    window.addEventListener("online", checkForUpdates);
    window.setInterval(checkForUpdates, 60 * 60 * 1000);
  });
}

const sections = [
  ["探险队", Users],
  ["宝可梦", PawPrint],
  ["道具与金钱", Backpack],
  ["冒险记录", BookOpen],
  ["快速存档", Footprints],
  ["委托任务", ScrollText],
] as const;

function App() {
  const [sample, setSample] = useState<Sample | null>(null);
  const [saved, setSaved] = useState<Sample | null>(null);
  const [pending, setPending] = useState<Sample>();
  const [copies, setCopies] = useState<Sample[]>([]);
  const [error, setError] = useState<{ title: string; message: string; damaged?: File }>();
  const [generation, setGeneration] = useState(0);
  const [entries, setEntries] = useState<NumberEntries>({});
  const [active, setActive] = useState<Exclude<NameKey, "team">>("partner");
  const [expanded, setExpanded] = useState(false);
  const [sync, setSync] = useState<Record<Role, boolean>>({
    hero: false,
    partner: false,
  });
  const [converting, setConverting] = useState(false);
  const [section, setSection] = useState(0);
  const [selected, setSelected] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [invalidFields, setInvalidFields] = useState(0);
  const invalidNumbers = !!invalidFields || Object.values(entries).some((entry) => entry?.invalid);
  const modified = useMemo(() => {
    if (!sample || !saved || sample === saved) return false;
    return (
      sample.points !== saved.points ||
      sample.time !== saved.time ||
      Object.entries(sample.names).some(([key, name]) => name !== saved.names[key as NameKey]) ||
      Object.entries(sample.friends).some(([slot, name]) => name !== saved.friends[+slot]) ||
      (sample.data !== saved.data && sample.data.some((byte, i) => byte !== saved.data[i])) ||
      (sample.quick !== saved.quick && sample.quick?.some((byte, i) => byte !== saved.quick?.[i]))
    );
  }, [sample, saved]);
  const unsaved = modified || invalidNumbers;

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator) || sample || copies.length) return;
    let controlled = !!navigator.serviceWorker.controller;
    const reload = () => {
      if (controlled) window.location.reload();
      controlled = true;
    };
    navigator.serviceWorker.addEventListener("controllerchange", reload);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", reload);
  }, [sample, copies.length]);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const invalid =
    !!error ||
    invalidNumbers ||
    !sample ||
    Object.values(sample.names).some((name) => problem(name)) ||
    Object.values(sample.friends).some((name) => problem(name));
  const speaker = active === "hero" || active === "heroOriginal" ? "hero" : "partner";
  const showOriginals =
    sample?.edition === "eos" &&
    (expanded ||
      roles.some((role) => {
        const key = originalFor[role];
        return sample.names[key] !== sample.original.names[key];
      }));
  const close = () => setConverting(false);

  function select(file: Sample) {
    setError(undefined);
    setPending(undefined);
    setGeneration((i) => i + 1);
    setSample(file);
    setSaved(file);
    setEntries({});
    setActive("partner");
    setSection(0);
    setSelected(0);
    setExpanded(false);
    setSync({ hero: false, partner: false });
    close();
  }

  function requestSelect(file: Sample) {
    setCopies([]);
    if (unsaved) setPending(file);
    else select(file);
  }

  async function upload(file: File, repair = false) {
    const result = openSave(new Uint8Array(await file.arrayBuffer()), file.name, repair);
    if (typeof result === "string") {
      setError({
        title: `无法打开“${file.name}”`,
        message: result,
        damaged: !repair && result.includes("校验值不符") ? file : undefined,
      });
    } else if (result.length > 1) setCopies(result);
    else requestSelect(result[0]);
  }

  function update(values: Partial<Sample>) {
    setSample((current) => current && { ...current, ...values });
  }

  function edit(values: Partial<Names>, changed?: Partial<Sample>) {
    if (!sample) return;
    const next = { ...sample.names, ...values };
    if (sample.edition === "eos") {
      for (const role of roles) {
        const original = originalFor[role];
        if (!sync[role]) continue;
        if (role in values && !(original in values)) next[original] = next[role];
        if (next[original] !== next[role]) setSync((current) => ({ ...current, [role]: false }));
      }
    }
    const data = (changed?.data ?? sample.data).slice();
    const roster = (changed?.roster ?? sample.roster).map((member, i) => {
      if (i > 1 || next[roles[i]] === member.name || problem(next[roles[i]])) return member;
      storeNickname(data, sample.layout, member, next[roles[i]]);
      return { ...member, name: next[roles[i]] };
    });
    update({ ...changed, names: next, roster, data });
  }

  const damaged = error?.damaged;
  const notice = error && (
    <Alert
      className="se-notice"
      type="error"
      showIcon
      closable={{ "aria-label": "关闭", onClose: () => setError(undefined) }}
      title={error.title}
      description={
        <>
          {error.message}
          {damaged && (
            <button
              className="se-button se-secondary"
              onClick={() => upload(damaged, true)}
            >
              尝试修复校验值
            </button>
          )}
        </>
      }
    />
  );

  return (
    <div
      className="se-app"
      data-edition={sample?.edition ?? "eos"}
      data-empty={!sample}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.relatedTarget) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) upload(file);
      }}
    >
      <Header
        sample={sample}
        invalid={invalid}
        onUpload={upload}
        onDownload={setSaved}
        onError={(message) => setError({ title: "无法导出存档", message })}
      />
      <main
        key={generation}
        className="se-wrap"
      >
        {!sample ? (
          <section
            className="se-panel se-welcome"
            data-dragging={dragging}
          >
            <button
              className="se-button se-primary"
              onClick={() => document.getElementById("save-file")!.click()}
            >
              <FolderOpen />
              选择存档
            </button>
            {notice}
          </section>
        ) : (
          <InvalidFields value={setInvalidFields}>
            {notice}
            {sample.warnings.map((message) => (
              <Alert
                className="se-notice"
                key={message}
                type="warning"
                showIcon
                title={message}
              />
            ))}
            <nav
              className="se-tabs se-sections"
              aria-label="编辑内容"
            >
              {sections.map(([name, Icon], index) => (
                <button
                  key={name}
                  className="se-button"
                  aria-pressed={section === index}
                  onClick={() => setSection(index)}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </nav>
            <div hidden={section !== 0}>
              <div className="se-workspace">
                <Team
                  sample={sample}
                  speaker={speaker}
                  onActivate={setActive}
                  entries={entries}
                  onEntry={(label, entry) => setEntries((current) => ({ ...current, [label]: entry }))}
                  onEdit={edit}
                  onUpdate={update}
                  onOpen={() => setConverting(true)}
                  expanded={expanded}
                  sync={sync}
                  onMember={(index) => {
                    setSelected(index);
                    setSection(1);
                  }}
                  onExpand={() => {
                    if (expanded) setActive(speaker);
                    setExpanded(!expanded);
                  }}
                  onSync={(role, checked) => {
                    setSync({ ...sync, [role]: checked });
                    if (checked) edit({ [originalFor[role]]: sample.names[role] });
                  }}
                />
                <Preview
                  sample={sample}
                  speaker={speaker}
                  active={active}
                  onActivate={setActive}
                  showOriginals={showOriginals}
                />
              </div>
            </div>
            {(section === 1 || section === 4) && (
              <Members
                key={section}
                sample={sample}
                quick={section === 4}
                selected={selected}
                onSelect={setSelected}
                onUpdate={update}
                onEdit={edit}
              />
            )}
            {section === 2 && (
              <Inventory
                sample={sample}
                onUpdate={update}
              />
            )}
            {section === 3 && (
              <Records
                sample={sample}
                onUpdate={update}
              />
            )}
            {section === 5 && (
              <Missions
                sample={sample}
                onUpdate={update}
              />
            )}
          </InvalidFields>
        )}
        <footer className="se-footer">设计：Xzonn</footer>
      </main>
      {sample && converting && (
        <ConvertModal
          sample={sample}
          onClose={close}
          onApply={(values) => {
            edit(values);
            close();
          }}
        />
      )}
      {copies.length > 1 && (
        <ProgressModal
          copies={copies}
          onClose={() => setCopies([])}
          onSelect={requestSelect}
        />
      )}
      {pending && (
        <Modal
          title="有未保存的修改"
          action="放弃修改并打开"
          onClose={() => setPending(undefined)}
          onConfirm={() => select(pending)}
        >
          <p>打开“{pending.file}”会丢失当前存档中未保存的修改。</p>
        </Modal>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <ConfigProvider
    getPopupContainer={() => document.querySelector<HTMLElement>(".se-app")!}
    theme={{
      token: { fontFamily: '"MiSans", sans-serif', fontSize: 15, borderRadius: 8, controlHeight: 44 },
      components: {
        Select: {
          colorText: "var(--ink)",
          colorBorder: "var(--border)",
          colorBgElevated: "var(--paper)",
          controlItemBgActiveHover: "var(--accent-soft)",
          selectorBg: "var(--paper)",
          hoverBorderColor: "var(--accent)",
          activeBorderColor: "var(--accent)",
          activeOutlineColor: "var(--accent-soft)",
          optionActiveBg: "var(--bg-subtle)",
          optionPadding: "6px 12px",
          optionSelectedBg: "var(--accent-soft)",
          optionSelectedColor: "var(--accent)",
        },
      },
    }}
  >
    <App />
  </ConfigProvider>,
);
