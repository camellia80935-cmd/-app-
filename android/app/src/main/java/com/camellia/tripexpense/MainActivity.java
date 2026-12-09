package com.camellia.tripexpense;

import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private String lastDispatchedMotionTool = "pen";

    @Override
    public boolean dispatchTouchEvent(MotionEvent event) {
        handleStylusMotionEvent(event);
        return super.dispatchTouchEvent(event);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent event) {
        handleStylusMotionEvent(event);
        return super.dispatchGenericMotionEvent(event);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
            boolean isStylusSource =
                (event.getSource() & InputDevice.SOURCE_STYLUS) == InputDevice.SOURCE_STYLUS;
            int keyCode = event.getKeyCode();
            boolean isStylusKey =
                keyCode == KeyEvent.KEYCODE_F19
                    || keyCode == KeyEvent.KEYCODE_F20
                    || keyCode == 308
                    || keyCode == 309
                    || keyCode == 310;
            if (isStylusSource || isStylusKey) {
                emitPencilActionToWebView("{\"action\":\"toggle\",\"source\":\"key_event\"}");
            }
        }
        return super.dispatchKeyEvent(event);
    }

    private void handleStylusMotionEvent(MotionEvent event) {
        if (event.getPointerCount() > 0) {
            int toolType = event.getToolType(0);
            if (toolType == MotionEvent.TOOL_TYPE_ERASER) {
                if (!"eraser".equals(lastDispatchedMotionTool)) {
                    lastDispatchedMotionTool = "eraser";
                    emitPencilActionToWebView(
                        "{\"action\":\"mode\",\"tool\":\"eraser\",\"source\":\"tool_type_eraser\"}"
                    );
                }
            } else if (toolType == MotionEvent.TOOL_TYPE_STYLUS) {
                if ("eraser".equals(lastDispatchedMotionTool)) {
                    lastDispatchedMotionTool = "pen";
                    emitPencilActionToWebView(
                        "{\"action\":\"mode\",\"tool\":\"pen\",\"source\":\"tool_type_stylus\"}"
                    );
                }
            }
        }

        if (event.getActionMasked() == MotionEvent.ACTION_BUTTON_PRESS) {
            int actionButton = event.getActionButton();
            if ((actionButton
                    & (MotionEvent.BUTTON_STYLUS_PRIMARY | MotionEvent.BUTTON_STYLUS_SECONDARY))
                != 0) {
                emitPencilActionToWebView("{\"action\":\"toggle\",\"source\":\"stylus_button\"}");
            }
        }
    }

    private void emitPencilActionToWebView(final String detailJson) {
        if (getBridge() == null) {
            return;
        }
        final WebView webView = getBridge().getWebView();
        if (webView == null) {
            return;
        }
        webView.post(
            () ->
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('oppo-pencil-action', { detail: "
                        + detailJson
                        + " }));",
                    null
                )
        );
    }
}
