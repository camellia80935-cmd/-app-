import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../client/App';

describe('0.1.0 M1 Core Ledger UI', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens on today with clean empty state and no M2-M4 placeholders', async () => {
    render(<App initialToday="2026-12-08" />);

    expect(await screen.findByText('2026年 12月')).toBeInTheDocument();
    expect(screen.getByText('2026-12-08 周二')).toBeInTheDocument();
    expect(screen.getByText('✓ 暂无待开发票')).toBeInTheDocument();
    expect(screen.getByText('当日暂无报销费用')).toBeInTheDocument();

    expect(screen.queryByText('月度汇总')).not.toBeInTheDocument();
    expect(screen.queryByText('电脑看账')).not.toBeInTheDocument();
  });

  it('marks trip day with location, creates 3-level category expense, and quick-issues invoice', async () => {
    render(<App initialToday="2026-12-08" />);
    await screen.findByText('2026-12-08 周二');

    // Toggle trip day ON and enter location
    const tripSwitch = screen.getByRole('switch', { name: '出差日' });
    fireEvent.click(tripSwitch);
    const locInput = screen.getByLabelText('出差地点 / 事由');
    fireEvent.change(locInput, { target: { value: '上海' } });
    fireEvent.blur(locInput);

    await waitFor(() => {
      expect(screen.getByText('出差·上海')).toBeInTheDocument();
    });

    // Open P-03 modal to add 3-level category expense
    fireEvent.click(screen.getAllByRole('button', { name: '+ 记一笔' })[0]);
    const dialog = await screen.findByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText('金额（人民币 ¥，必填）'), {
      target: { value: '128.50' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: '出行方式' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '汽车' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '公车 · 加油费' }));
    fireEvent.change(within(dialog).getByLabelText('简要说明（选填）'), {
      target: { value: '高速服务区加油' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: '保存' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(screen.getByText('出行 · 公车 · 加油费')).toBeInTheDocument();
    expect(screen.getByText('高速服务区加油')).toBeInTheDocument();
    expect(screen.getByText(/待开发票 1 笔/)).toBeInTheDocument();

    // Quick-issue invoice from day list stamp (both click and keyboard Enter must NOT open edit modal)
    const stampBtn = screen.getByRole('button', { name: '待开发票' });
    stampBtn.focus();
    fireEvent.click(stampBtn);
    await waitFor(() => {
      expect(screen.getByText('✓ 暂无待开发票')).toBeInTheDocument();
    });
    expect(screen.getByText('已开发票')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Turn trip day OFF -> expense must remain
    fireEvent.click(screen.getByRole('switch', { name: '出差日' }));
    await waitFor(() => {
      expect(screen.queryByText('出差·上海')).not.toBeInTheDocument();
    });
    expect(screen.getByText('出行 · 公车 · 加油费')).toBeInTheDocument();
  });

  it('requires holding 1.3s to delete an expense in P-03 edit mode', async () => {
    render(<App initialToday="2026-12-08" />);
    await screen.findByText('2026-12-08 周二');

    fireEvent.click(screen.getAllByRole('button', { name: '+ 记一笔' })[0]);
    const createDialog = await screen.findByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText('金额（人民币 ¥，必填）'), {
      target: { value: '45.00' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: '保存' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Open edit modal
    fireEvent.click(screen.getByText('市内交通 · 打车'));
    const editDialog = await screen.findByRole('dialog');
    const deleteBtn = within(editDialog).getByRole('button', { name: '按住 1.3s 删除' });

    vi.useFakeTimers();

    // Hold for 700ms and release -> should NOT delete
    fireEvent.mouseDown(deleteBtn);
    act(() => {
      vi.advanceTimersByTime(700);
    });
    fireEvent.mouseUp(deleteBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Hold for 1350ms -> should delete and close
    fireEvent.mouseDown(deleteBtn);
    await act(async () => {
      vi.advanceTimersByTime(1350);
    });

    vi.useRealTimers();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('当日暂无报销费用')).toBeInTheDocument();
  });

  it('supports cross-month pending invoice drawer filtering, locating, and reload persistence', async () => {
    const { unmount } = render(<App initialToday="2026-12-08" />);
    await screen.findByText('2026-12-08 周二');

    // Navigate to previous month (2026-11) and add a pending expense
    fireEvent.click(screen.getByRole('button', { name: '上个月' }));
    expect(await screen.findByText('2026年 11月')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: '+ 记一笔' })[0]);
    const novDialog = await screen.findByRole('dialog');
    fireEvent.change(within(novDialog).getByLabelText('金额（人民币 ¥，必填）'), {
      target: { value: '200.00' },
    });
    fireEvent.click(within(novDialog).getByRole('button', { name: '保存' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Return to today (2026-12-08) and add another pending expense
    fireEvent.click(screen.getByRole('button', { name: '今天' }));
    expect(await screen.findByText('2026年 12月')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: '+ 记一笔' })[0]);
    const decDialog = await screen.findByRole('dialog');
    fireEvent.change(within(decDialog).getByLabelText('金额（人民币 ¥，必填）'), {
      target: { value: '80.00' },
    });
    fireEvent.click(within(decDialog).getByRole('button', { name: '保存' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Top banner shows 2 pending across both months
    const bannerBtn = screen.getByRole('button', { name: /待开发票 2 笔/ });
    expect(bannerBtn).toHaveTextContent('¥280.00');

    // Open P-04 drawer
    fireEvent.click(bannerBtn);
    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText('共 2 笔待开发票 · 合计 ¥280.00')).toBeInTheDocument();

    // Filter to current month only
    fireEvent.click(within(drawer).getByRole('button', { name: '仅看本月' }));
    await waitFor(() => {
      expect(within(drawer).getByText('共 1 笔待开发票 · 合计 ¥80.00')).toBeInTheDocument();
    });

    // Switch back to all and locate the November date
    fireEvent.click(within(drawer).getByRole('button', { name: '全部未开票' }));
    await waitFor(() => {
      expect(within(drawer).getByText('共 2 笔待开发票 · 合计 ¥280.00')).toBeInTheDocument();
    });
    const locateButtons = within(drawer).getAllByRole('button', { name: '定位到该日' });
    fireEvent.click(locateButtons[1]); // 2026-11-01 (sorted DESC)

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('2026年 11月')).toBeInTheDocument();
    expect(screen.getByText('2026-11-01 周日')).toBeInTheDocument();

    // Unmount and remount to verify persistence
    unmount();
    render(<App initialToday="2026-12-08" />);
    expect(await screen.findByRole('button', { name: /待开发票 2 笔/ })).toHaveTextContent('¥280.00');
  });
});
