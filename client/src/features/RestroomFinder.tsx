import { useContext, useState } from "react";
import { DoorOpen, Search, HandHelping, RefreshCw, MapPin } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { AppContext } from "../layouts/context";
import { api, type RecordData } from "../services/api";
import { Button, Status, ErrorState } from "../components/ui";
export function RestroomFinder({ compact = false }: { compact?: boolean }) {
  const { mutate, user } = useContext(AppContext);
  const [result, setResult] = useState<RecordData | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function find() {
    setBusy(true);
    setError("");
    try {
      setResult(await api("/restrooms/available"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!user.student_id) return null;
  return (
    <section className={`restroom-finder ${compact ? "compact" : ""}`}>
      <div className="restroom-find-head">
        <span className="restroom-symbol">
          <DoorOpen size={23} />
        </span>
        <div>
          <h2>Туалет рядом</h2>
          {!compact && <p>По последним сообщениям о занятости</p>}
        </div>
        <Button
          variant={compact ? "secondary" : "primary"}
          disabled={busy}
          onClick={find}
        >
          <Search size={17} />
          {busy ? "Ищем…" : "Найти свободный туалет"}
        </Button>
      </div>
      {error && <ErrorState message={error} />}
      <AnimatePresence initial={false}>
        {result && (
          <motion.div
            key="results"
            className="restroom-results"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <div className="restroom-result-title">
              <strong>
                {result.recommended
                  ? "Ближайший свободный"
                  : "Свободные места не подтверждены"}
              </strong>
              <button
                className="icon-button"
                aria-label="Обновить поиск"
                onClick={find}
              >
                <RefreshCw size={17} />
              </button>
            </div>
            {[result.active, result.recommended, ...result.alternatives]
              .filter(
                (z, i, list) =>
                  z && list.findIndex((x) => x?.id === z.id) === i,
              )
              .slice(0, 3)
              .map((z: RecordData) => (
                <div className="restroom-result" key={z.id}>
                  <MapPin size={18} />
                  <span>
                    <strong>
                      {z.floor} этаж{z.is_local ? " · ваш этаж" : ""}
                    </strong>
                    <small>
                      {z.state === "UNKNOWN"
                        ? "Занятость не подтверждена"
                        : z.estimate_minutes === null
                          ? "Время ожидания неизвестно"
                          : z.state === "OCCUPIED"
                            ? `Ожидание ≈ ${z.estimate_minutes} мин`
                            : `Свободно ${z.available_capacity} из ${z.capacity}`}
                    </small>
                  </span>
                  <Status value={z.state} />
                  {z.my_entry?.state === "IN_PROGRESS" && (
                    <Button
                      disabled={busy}
                      onClick={async () => {
                        if (await mutate(`/queues/${z.my_entry.id}/finish`))
                          await find();
                      }}
                    >
                      Освободить
                    </Button>
                  )}
                  {!z.my_entry &&
                    z.state === "AVAILABLE" &&
                    z.available_capacity > 0 && (
                      <Button
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          if (await mutate(`/restrooms/${z.id}/start`))
                            await find();
                          setBusy(false);
                        }}
                      >
                        Занять место
                      </Button>
                    )}
                </div>
              ))}
            <div className="restroom-results-bottom">
              <small>Сообщённая занятость может измениться.</small>
              <Button
                variant="ghost"
                disabled={!!result.assistance}
                onClick={async () => {
                  if (await mutate("/restrooms/assistance")) await find();
                }}
              >
                <HandHelping size={17} />
                {result.assistance ? "Помощь запрошена" : "Попросить помощь"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
