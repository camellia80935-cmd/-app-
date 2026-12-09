import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../client/App';

describe('0.2.0 M2 Handwriting/Text Notes & Monthly Summary UI', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('collapses P-02 by default, expands on date click or note button, and saves text note without overwriting trip day', async () => {
    const { unmount } = render(<App initialToday="2026-12-08" />);
    await screen.findByText('2026-12-08 周二');

    // Collapsed by default
    expect(screen.queryByRole('complementary', { name: '当日备注栏' })).not.toBeInTheDocument();

    // Mark trip day & location
    fireEvent.click(screen.getByRole('switch', { name: '出差日' }));
    const locInput = screen.getByLabelText('出差地点 / 事由');
    fireEvent.change(locInput, { target: { value: '上海' } });
    fireEvent.blur(locInput);
    await waitFor(() => {
      expect(screen.getByText('出差·上海')).toBeInTheDocument();
    });

    // Click calendar date -> expands P-02
    fireEvent.click(screen.getByRole('button', { name: '2026-12-08' }));
    const notePanel = await screen.findByRole('complementary', { name: '当日备注栏' });
    expect(within(notePanel).getByText('12-08 备注')).toBeInTheDocument();

    // Type text note and blur
    const textArea = within(notePanel).getByLabelText('当日文字备注');
    fireEvent.change(textArea, { target: { value: '上午拜访张总' } });
    fireEvent.blur(textArea);

    await waitFor(() => {
      expect(screen.getByTestId('note-icon-2026-12-08')).toBeInTheDocument();
    });
    expect(screen.getByText('出差·上海')).toBeInTheDocument();

    // Close and reopen via button
    fireEvent.click(within(notePanel).getByRole('button', { name: '收起 ✕' }));
    expect(screen.queryByRole('complementary', { name: '当日备注栏' })).not.toBeInTheDocument();

    unmount();
    render(<App initialToday="2026-12-08" />);
    expect(await screen.findByTestId('note-icon-2026-12-08')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '✎ 备注' }));
    expect(await screen.findByLabelText('当日文字备注')).toHaveValue('上午拜访张总');
  });

  it('enforces palm rejection, handles oppo-pencil-action, extends canvas, and supports 1.3s hold-to-clear with undo', async () => {
    const { unmount } = render(<App initialToday="2026-12-08" />);
    await screen.findByText('2026-12-08 周二');

    fireEvent.click(screen.getByRole('button', { name: '✎ 备注' }));
    const canvas = await screen.findByLabelText('手写备注画布');

    // Touch in default pen-only mode should NOT draw
    fireEvent.pointerDown(canvas, { pointerType: 'touch', clientX: 20, clientY: 20 });
    fireEvent.pointerMove(canvas, { pointerType: 'touch', clientX: 40, clientY: 40 });
    fireEvent.pointerUp(canvas, { pointerType: 'touch' });
    expect(screen.queryByTestId('note-icon-2026-12-08')).not.toBeInTheDocument();

    // Pen draws and persists
    fireEvent.pointerDown(canvas, { pointerType: 'pen', clientX: 20, clientY: 20, pressure: 0.6 });
    fireEvent.pointerMove(canvas, { pointerType: 'pen', clientX: 60, clientY: 50, pressure: 0.7 });
    fireEvent.pointerUp(canvas, { pointerType: 'pen' });

    await waitFor(() => {
      expect(screen.getByTestId('note-icon-2026-12-08')).toBeInTheDocument();
    });

    // Toggle palm-rejection to allow finger writing
    const fingerBtn = screen.getByRole('button', { name: '仅手写笔' });
    fireEvent.click(fingerBtn);
    expect(screen.getByRole('button', { name: '允许手指书写' })).toBeInTheDocument();

    // OPPO Pencil native action toggles pen <-> eraser
    act(() => {
      window.dispatchEvent(new CustomEvent('oppo-pencil-action', { detail: { action: 'toggle' } }));
    });
    expect(screen.getByRole('button', { name: '笔擦状态切换' })).toHaveTextContent('橡皮');

    // Selecting ink color switches back to pen
    fireEvent.click(screen.getByRole('button', { name: '墨色：靛蓝' }));
    expect(screen.getByRole('button', { name: '笔擦状态切换' })).toHaveTextContent('钢笔');

    // Extend canvas height 800 -> 1100
    expect(canvas).toHaveStyle({ height: '800px' });
    fireEvent.click(screen.getByRole('button', { name: '↓ 向下延展纸页' }));
    expect(canvas).toHaveStyle({ height: '1100px' });

    // Hold 1.3s to clear (600ms release does not clear, 1350ms clears), then undo restores
    const clearBtn = screen.getByRole('button', { name: '按住清空' });
    vi.useFakeTimers();
    fireEvent.mouseDown(clearBtn);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    fireEvent.mouseUp(clearBtn);
    expect(screen.getByTestId('note-icon-2026-12-08')).toBeInTheDocument();

    fireEvent.mouseDown(clearBtn);
    await act(async () => {
      vi.advanceTimersByTime(1350);
    });
    vi.useRealTimers();

    await waitFor(() => {
      expect(screen.queryByTestId('note-icon-2026-12-08')).not.toBeInTheDocument();
    });

    // Undo restores cleared stroke
    fireEvent.click(screen.getByRole('button', { name: '撤销' }));
    await waitFor(() => {
      expect(screen.getByTestId('note-icon-2026-12-08')).toBeInTheDocument();
    });

    // Remount preserves canvas height & stroke icon
    unmount();
    render(<App initialToday="2026-12-08" />);
    expect(await screen.findByTestId('note-icon-2026-12-08')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '✎ 备注' }));
    expect(await screen.findByLabelText('手写备注画布')).toHaveStyle({ height: '1100px' });
  });

  it('navigates to P-05 monthly summary, opens P-04 month-filtered drawer, and jumps back to P-01 + P-02', async () => {
    render(<App initialToday="2026-12-08" />);
    await screen.findByText('2026-12-08 周二');

    // Mark 12-08 as trip day & add pending expense
    fireEvent.click(screen.getByRole('switch', { name: '出差日' }));
    fireEvent.click(screen.getAllByRole('button', { name: '+ 记一笔' })[0]);
    const dialog1 = await screen.findByRole('dialog');
    fireEvent.change(within(dialog1).getByLabelText('金额（人民币 ¥，必填）'), {
      target: { value: '300.00' },
    });
    fireEvent.click(within(dialog1).getByRole('button', { name: '保存' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Add non-trip day expense on 12-09
    fireEvent.click(screen.getByRole('button', { name: '2026-12-09' }));
    fireEvent.click(screen.getAllByRole('button', { name: '+ 记一笔' })[0]);
    const dialog2 = await screen.findByRole('dialog');
    fireEvent.change(within(dialog2).getByLabelText('金额（人民币 ¥，必填）'), {
      target: { value: '50.00' },
    });
    fireEvent.click(within(dialog2).getByRole('button', { name: '保存' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Top summary capsule shows 1 trip day & ¥350.00
    const summaryBtn = await screen.findByRole('button', { name: /月度汇总/ });
    expect(summaryBtn).toHaveTextContent('1天 · ¥350.00');
    fireEvent.click(summaryBtn);

    expect(await screen.findByText('月度出差与报销自动汇总')).toBeInTheDocument();
    expect(screen.getByText('1 天')).toBeInTheDocument();
    expect(screen.getAllByText('¥350.00').length).toBeGreaterThanOrEqual(1);

    // Click pending invoice row in P-05 -> opens P-04 drawer preset to 仅看本月
    fireEvent.click(screen.getByRole('button', { name: /待开发票（2 笔/ }));
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('共 2 笔待开发票 · 合计 ¥350.00')).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: '关闭抽屉' }));

    // Return to P-01 and click top pending banner -> must reset to 全部未开票
    fireEvent.click(screen.getByRole('button', { name: '← 返回日历账本' }));
    fireEvent.click(await screen.findByRole('button', { name: /待开发票 2 笔/ }));
    const drawerFromTop = await screen.findByRole('dialog');
    expect(within(drawerFromTop).getByRole('button', { name: '全部未开票' })).toHaveClass('bg-[#433D36]');
    fireEvent.click(within(drawerFromTop).getByRole('button', { name: '关闭抽屉' }));
    fireEvent.click(await screen.findByRole('button', { name: /月度汇总/ }));

    // Jump back to 12-08 from trip sticker -> P-01 + P-02 expanded
    fireEvent.click(screen.getByRole('button', { name: '12-08' }));
    expect(await screen.findByRole('complementary', { name: '当日备注栏' })).toBeInTheDocument();
    expect(screen.getByText('2026-12-08 周二')).toBeInTheDocument();
  });

  it('restores previous stroke snapshot on undo and reapplies on redo under StrictMode', async () => {
    render(
      <StrictMode>
        <App initialToday="2026-12-08" />
      </StrictMode>
    );
    await screen.findByText('2026-12-08 周二');

    fireEvent.click(screen.getByRole('button', { name: '✎ 备注' }));
    const canvas = await screen.findByLabelText('手写备注画布');

    // Draw 2 pen strokes
    fireEvent.pointerDown(canvas, { pointerType: 'pen', clientX: 10, clientY: 10 });
    fireEvent.pointerMove(canvas, { pointerType: 'pen', clientX: 30, clientY: 30 });
    fireEvent.pointerUp(canvas, { pointerType: 'pen' });

    fireEvent.pointerDown(canvas, { pointerType: 'pen', clientX: 40, clientY: 40 });
    fireEvent.pointerMove(canvas, { pointerType: 'pen', clientX: 60, clientY: 60 });
    fireEvent.pointerUp(canvas, { pointerType: 'pen' });

    // Switch to eraser and draw 3rd stroke
    fireEvent.click(screen.getByRole('button', { name: '笔擦状态切换' }));
    fireEvent.pointerDown(canvas, { pointerType: 'pen', clientX: 45, clientY: 45 });
    fireEvent.pointerMove(canvas, { pointerType: 'pen', clientX: 55, clientY: 55 });
    fireEvent.pointerUp(canvas, { pointerType: 'pen' });

    await waitFor(() => {
      const db = JSON.parse(window.localStorage.getItem('trip_expense_db_v1') || '{}');
      const strokes = JSON.parse(db.handwriting_notes['2026-12-08'].strokes_json);
      expect(strokes).toHaveLength(3);
    });

    // Undo removes eraser stroke (2 pen strokes remain)
    fireEvent.click(screen.getByRole('button', { name: '撤销' }));
    await waitFor(() => {
      const db = JSON.parse(window.localStorage.getItem('trip_expense_db_v1') || '{}');
      const strokes = JSON.parse(db.handwriting_notes['2026-12-08'].strokes_json);
      expect(strokes).toHaveLength(2);
    });

    // Redo reapplies eraser stroke (3 strokes)
    fireEvent.click(screen.getByRole('button', { name: '重做' }));
    await waitFor(() => {
      const db = JSON.parse(window.localStorage.getItem('trip_expense_db_v1') || '{}');
      const strokes = JSON.parse(db.handwriting_notes['2026-12-08'].strokes_json);
      expect(strokes).toHaveLength(3);
    });
  });
});
