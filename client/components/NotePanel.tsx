import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CANVAS_EXTEND_STEP,
  DEFAULT_CANVAS_HEIGHT,
} from '../services/ledgerService';
import type { HandwritingStroke, HandwritingTool, InkColor } from '../types/ledger';
import { HoldConfirmButton } from './ui/HoldConfirmButton';

interface NotePanelProps {
  selectedDate: string;
  initialTextNote: string;
  loadHandwriting: (dateStr: string) => Promise<{
    strokes: HandwritingStroke[];
    strokeCount: number;
    canvasHeight: number;
  }>;
  onSaveTextNote: (dateStr: string, textNote: string) => Promise<void>;
  onSaveHandwriting: (
    dateStr: string,
    strokes: HandwritingStroke[],
    canvasHeight: number
  ) => Promise<void>;
  onClose: () => void;
  onNotifyToast: (message: string) => void;
}

const INK_COLORS: { color: InkColor; label: string }[] = [
  { color: '#433D36', label: '墨色：茶黑' },
  { color: '#3B5B9E', label: '墨色：靛蓝' },
  { color: '#C8503B', label: '墨色：朱砂' },
];

function drawStrokeOnContext(ctx: CanvasRenderingContext2D, stroke: HandwritingStroke): void {
  if (stroke.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
  }

  if (stroke.points.length === 1) {
    const [x, y, pressure] = stroke.points[0];
    const r = Math.max(1, (stroke.width * (0.75 + pressure * 0.5)) / 2);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  for (let i = 1; i < stroke.points.length; i++) {
    const [x0, y0] = stroke.points[i - 1];
    const [x1, y1, p1] = stroke.points[i];
    ctx.beginPath();
    ctx.lineWidth =
      stroke.tool === 'eraser' ? stroke.width : stroke.width * (0.75 + (p1 || 0.5) * 0.5);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

export function NotePanel({
  selectedDate,
  initialTextNote,
  loadHandwriting,
  onSaveTextNote,
  onSaveHandwriting,
  onClose,
  onNotifyToast,
}: NotePanelProps) {
  const [textDraft, setTextDraft] = useState(initialTextNote);
  const [saveStatus, setSaveStatus] = useState<'已自动保存' | '保存中…'>('已自动保存');
  const [tool, setTool] = useState<HandwritingTool>('pen');
  const [inkColor, setInkColor] = useState<InkColor>('#433D36');
  const [brushWidth, setBrushWidth] = useState<number>(2);
  const [allowFingerWrite, setAllowFingerWrite] = useState(false);

  const [strokes, setStrokes] = useState<HandwritingStroke[]>([]);
  const [canvasHeight, setCanvasHeight] = useState<number>(DEFAULT_CANVAS_HEIGHT);
  const [undoStack, setUndoStack] = useState<HandwritingStroke[][]>([]);
  const [redoStack, setRedoStack] = useState<HandwritingStroke[][]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<HandwritingStroke | null>(null);
  const strokesRef = useRef<HandwritingStroke[]>([]);
  const canvasHeightRef = useRef<number>(DEFAULT_CANVAS_HEIGHT);
  const toolRef = useRef<HandwritingTool>('pen');

  strokesRef.current = strokes;
  canvasHeightRef.current = canvasHeight;
  toolRef.current = tool;

  useEffect(() => {
    if (textDebounceRef.current !== null) {
      clearTimeout(textDebounceRef.current);
      textDebounceRef.current = null;
    }
    setTextDraft(initialTextNote);
    setSaveStatus('已自动保存');
  }, [selectedDate, initialTextNote]);

  useEffect(() => {
    return () => {
      if (textDebounceRef.current !== null) {
        clearTimeout(textDebounceRef.current);
      }
    };
  }, []);

  const redrawCanvas = useCallback((nextStrokes: HandwritingStroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const st of nextStrokes) {
      drawStrokeOnContext(ctx, st);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setUndoStack([]);
    setRedoStack([]);
    void (async () => {
      const data = await loadHandwriting(selectedDate);
      if (!active) return;
      setStrokes(data.strokes);
      setCanvasHeight(data.canvasHeight);
      const canvas = canvasRef.current;
      if (canvas) {
        const w = canvas.parentElement?.clientWidth || 320;
        canvas.width = w;
        canvas.height = data.canvasHeight;
      }
      redrawCanvas(data.strokes);
    })();
    return () => {
      active = false;
    };
  }, [selectedDate, loadHandwriting, redrawCanvas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      const w = canvas.parentElement?.clientWidth || 320;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== canvasHeight) canvas.height = canvasHeight;
      redrawCanvas(strokesRef.current);
    };
    syncSize();
    const parent = canvas.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      syncSize();
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [canvasHeight, strokes, redrawCanvas]);

  useEffect(() => {
    const handlePencilEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ action?: string; tool?: HandwritingTool }>).detail;
      if (detail?.tool === 'pen' || detail?.tool === 'eraser') {
        if (toolRef.current !== detail.tool) {
          setTool(detail.tool);
          onNotifyToast(
            detail.tool === 'eraser' ? 'OPPO Pencil 已切换：橡皮擦' : 'OPPO Pencil 已切换：钢笔'
          );
        }
        return;
      }
      const next: HandwritingTool = toolRef.current === 'pen' ? 'eraser' : 'pen';
      setTool(next);
      onNotifyToast(next === 'eraser' ? 'OPPO Pencil 已切换：橡皮擦' : 'OPPO Pencil 已切换：钢笔');
    };

    window.addEventListener('oppo-pencil-action', handlePencilEvent);
    window.addEventListener('oppo-pencil-toggle', handlePencilEvent);
    return () => {
      window.removeEventListener('oppo-pencil-action', handlePencilEvent);
      window.removeEventListener('oppo-pencil-toggle', handlePencilEvent);
    };
  }, [onNotifyToast]);

  const handleTextChange = (val: string) => {
    setTextDraft(val);
    setSaveStatus('保存中…');
    const targetDate = selectedDate;
    if (textDebounceRef.current !== null) {
      clearTimeout(textDebounceRef.current);
    }
    textDebounceRef.current = setTimeout(() => {
      textDebounceRef.current = null;
      void onSaveTextNote(targetDate, val).then(() => {
        setSaveStatus('已自动保存');
      });
    }, 250);
  };

  const handleTextBlur = () => {
    if (textDebounceRef.current !== null) {
      clearTimeout(textDebounceRef.current);
      textDebounceRef.current = null;
    }
    if (textDraft !== initialTextNote) {
      setSaveStatus('保存中…');
      void onSaveTextNote(selectedDate, textDraft).then(() => {
        setSaveStatus('已自动保存');
      });
    }
  };

  const persistStrokes = async (
    targetDate: string,
    nextStrokes: HandwritingStroke[],
    height: number
  ) => {
    setSaveStatus('保存中…');
    await onSaveHandwriting(targetDate, nextStrokes, height);
    setSaveStatus('已自动保存');
  };

  const handleToggleToolBadge = () => {
    const next: HandwritingTool = tool === 'pen' ? 'eraser' : 'pen';
    setTool(next);
    onNotifyToast(next === 'eraser' ? '已切换为橡皮擦' : '已切换为钢笔');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch' && !allowFingerWrite) {
      return;
    }

    let activeTool = toolRef.current;
    if (e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32) !== 0)) {
      if (activeTool !== 'eraser') {
        activeTool = 'eraser';
        setTool('eraser');
        onNotifyToast('OPPO Pencil 已切换：橡皮擦');
      }
    }

    if (activeTool === 'eraser' && strokesRef.current.length === 0) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    isDrawingRef.current = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic test event lacks active pointerId
    }

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = typeof e.pressure === 'number' && e.pressure > 0 ? e.pressure : 0.5;

    const prevSnapshot = strokesRef.current;
    setUndoStack((prev) => [...prev, prevSnapshot]);
    setRedoStack([]);

    const newStroke: HandwritingStroke = {
      tool: activeTool,
      color: inkColor,
      width: activeTool === 'eraser' ? 14 : brushWidth,
      points: [[x, y, pressure]],
    };
    activeStrokeRef.current = newStroke;
    const nextStrokes = [...prevSnapshot, newStroke];
    strokesRef.current = nextStrokes;
    setStrokes(nextStrokes);
    redrawCanvas(nextStrokes);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = typeof e.pressure === 'number' && e.pressure > 0 ? e.pressure : 0.5;
    activeStrokeRef.current.points.push([x, y, pressure]);
    redrawCanvas(strokesRef.current);
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    void persistStrokes(selectedDate, strokesRef.current, canvasHeightRef.current);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    const currentSnapshot = strokesRef.current;
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, currentSnapshot]);
    strokesRef.current = prevSnapshot;
    setStrokes(prevSnapshot);
    redrawCanvas(prevSnapshot);
    void persistStrokes(selectedDate, prevSnapshot, canvasHeightRef.current);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    const currentSnapshot = strokesRef.current;
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, currentSnapshot]);
    strokesRef.current = nextSnapshot;
    setStrokes(nextSnapshot);
    redrawCanvas(nextSnapshot);
    void persistStrokes(selectedDate, nextSnapshot, canvasHeightRef.current);
  };

  const handleClearConfirmed = () => {
    if (strokesRef.current.length === 0) return;
    const currentSnapshot = strokesRef.current;
    setUndoStack((prev) => [...prev, currentSnapshot]);
    setRedoStack([]);
    strokesRef.current = [];
    setStrokes([]);
    redrawCanvas([]);
    void persistStrokes(selectedDate, [], canvasHeightRef.current);
    onNotifyToast('已清空画布（可点击“撤销”恢复）');
  };

  const handleExtendCanvas = () => {
    const nextHeight = canvasHeightRef.current + CANVAS_EXTEND_STEP;
    setCanvasHeight(nextHeight);
    void persistStrokes(selectedDate, strokesRef.current, nextHeight);
    onNotifyToast('已向下延展纸页');
  };

  return (
    <aside
      aria-label="当日备注栏"
      className="lg:col-span-3 xl:col-span-4 border-t lg:border-t-0 lg:border-l border-[#E4DDD2] bg-[#FAF7F2] p-4 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between pb-2 border-b border-dashed border-[#DFD8CC]">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[#433D36] font-num">
            {selectedDate.slice(5)} 备注
          </span>
          <span className="text-[11px] text-[#2F856B]">{saveStatus}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="paper-btn px-2 py-0.5 rounded-lg bg-[#FFFDF9] text-xs text-[#857D73] hover:text-[#433D36] cursor-pointer"
        >
          收起 ✕
        </button>
      </div>

      <textarea
        rows={2}
        aria-label="当日文字备注"
        placeholder="键盘打字输入当天文字备注…"
        value={textDraft}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleTextBlur}
        className="w-full px-3 py-2 text-xs rounded-xl bg-[#FFFDF9] border border-[#DFD8CC] focus:border-[#3B5B9E] focus:outline-none resize-none text-[#433D36] placeholder-[#A8A095]"
      />

      <div className="p-2 rounded-xl bg-[#FFFDF9] border border-[#E4DDD2] flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="笔擦状态切换"
            onClick={handleToggleToolBadge}
            title="支持 OPPO Pencil 3 Pro 笔身切换（也可轻点切换）"
            className={`px-2.5 py-1 rounded-lg border font-medium flex items-center gap-1 cursor-pointer ${
              tool === 'eraser'
                ? 'bg-[#FDF3E4] border-[#F0D3C8] text-[#C8503B]'
                : 'bg-[#EDF2FC] border-[#C6D5F5] text-[#385599]'
            }`}
          >
            <span>{tool === 'eraser' ? '⌫' : '✎'}</span>
            <span>{tool === 'eraser' ? '橡皮' : '钢笔'}</span>
          </button>

          <span className="w-px h-4 bg-[#E4DDD2]" />

          {INK_COLORS.map((c) => {
            const active = inkColor === c.color && tool === 'pen';
            return (
              <button
                key={c.color}
                type="button"
                aria-label={c.label}
                aria-pressed={active}
                onClick={() => {
                  setInkColor(c.color);
                  setTool('pen');
                }}
                style={{ backgroundColor: c.color }}
                className={`w-4 h-4 rounded-full cursor-pointer ${
                  active ? 'ring-2 ring-offset-1 ring-[#3B5B9E]' : ''
                }`}
              />
            );
          })}

          <span className="w-px h-4 bg-[#E4DDD2]" />

          <button
            type="button"
            onClick={() => setBrushWidth(2)}
            aria-pressed={brushWidth === 2}
            className={`px-1.5 py-0.5 rounded cursor-pointer ${
              brushWidth === 2
                ? 'bg-[#433D36] text-[#FFFDF9]'
                : 'bg-[#FAF7F2] border border-[#DFD8CC] text-[#433D36]'
            }`}
          >
            细
          </button>
          <button
            type="button"
            onClick={() => setBrushWidth(4.5)}
            aria-pressed={brushWidth > 2}
            className={`px-1.5 py-0.5 rounded cursor-pointer ${
              brushWidth > 2
                ? 'bg-[#433D36] text-[#FFFDF9]'
                : 'bg-[#FAF7F2] border border-[#DFD8CC] text-[#433D36]'
            }`}
          >
            中
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#DFD8CC] hover:bg-[#F4F1EB] disabled:opacity-40 cursor-pointer"
          >
            撤销
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#DFD8CC] hover:bg-[#F4F1EB] disabled:opacity-40 cursor-pointer"
          >
            重做
          </button>
          <HoldConfirmButton
            onConfirm={handleClearConfirmed}
            label="按住清空"
            holdingLabel="继续按住…"
            className="px-2 py-1 rounded-lg"
          />
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] px-1 text-[#857D73]">
        <span>手写防误触（单指可上下滚动纸页）</span>
        <button
          type="button"
          aria-pressed={allowFingerWrite}
          onClick={() => setAllowFingerWrite((v) => !v)}
          className={`px-2 py-0.5 rounded-full border cursor-pointer ${
            allowFingerWrite
              ? 'bg-[#EDF2FC] border-[#3B5B9E] text-[#385599]'
              : 'border-[#DDD5C9] bg-[#FFFDF9] text-[#433D36]'
          }`}
        >
          {allowFingerWrite ? '允许手指书写' : '仅手写笔'}
        </button>
      </div>

      <div className="h-[340px] overflow-y-auto rounded-xl border border-[#DDD5C9] bg-[#FFFDF8] relative">
        <div className="ruled-paper relative w-full" style={{ height: `${canvasHeight}px` }}>
          <canvas
            ref={canvasRef}
            aria-label="手写备注画布"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            style={{
              touchAction: allowFingerWrite ? 'none' : 'pan-y',
              height: `${canvasHeight}px`,
            }}
            className="block w-full cursor-crosshair"
          />
        </div>
        <div className="p-2 text-center border-t border-dashed border-[#EFE9DE] bg-[#FFFDF8]">
          <button
            type="button"
            onClick={handleExtendCanvas}
            className="text-[11px] text-[#3B5B9E] hover:underline cursor-pointer"
          >
            ↓ 向下延展纸页
          </button>
        </div>
      </div>
    </aside>
  );
}
