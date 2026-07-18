"""
Gold Price Desktop Widget - 使用金投网数据源，显示人民币/克
标题栏自动隐藏
"""

import tkinter as tk
import threading
import json
import urllib.request
from datetime import datetime
import warnings
import platform

warnings.filterwarnings("ignore")

IS_WINDOWS = platform.system() == "Windows"


class GoldPriceWidget:
    COLORS = {
        "bg": "#0d0d1a",
        "card": "#1c1c2e",
        "border": "#2a2a4a",
        "gold": "#f5c842",
        "text": "#ffffff",
        "dim": "#888888",
        "green": "#34d399",
        "red": "#f87171",
        "blue": "#60a5fa",
        "status_bg": "#0a0a15",
        "titlebar_bg": "#15152a",
    }

    def __init__(self):
        self.root = tk.Tk()
        self.root.title("Gold Price")
        self.root.configure(bg=self.COLORS["bg"])

        # Remove native title bar
        self.root.overrideredirect(True)

        # Window size and position
        self.win_w = 420
        self.win_h = 400
        sw = self.root.winfo_screenwidth()
        sh = self.root.winfo_screenheight()
        self.root.geometry(f"{self.win_w}x{self.win_h}+{sw - self.win_w - 30}+{sh - self.win_h - 80}")

        self.is_topmost = True
        self.is_maximized = False
        self.price_cny = None
        self.price_usd = None
        self.day_open = None
        self.day_high = None
        self.day_low = None
        self.history = []
        self.is_dragging = False
        self.exchange_rate = 7.25

        self._setup_ui()
        self._make_draggable()
        self._apply_initial_topmost()

        self.root.after(500, self._fetch_price)

    def _setup_ui(self):
        # === Auto-hide Title Bar ===
        self.titlebar = tk.Frame(self.root, bg=self.COLORS["titlebar_bg"], height=30)
        self.titlebar.pack(fill=tk.X)
        self.titlebar.pack_propagate(False)

        # Window buttons (Windows style: right side)
        btn_frame = tk.Frame(self.titlebar, bg=self.COLORS["titlebar_bg"])
        btn_frame.pack(side=tk.RIGHT)

        # Close button
        self.close_btn = tk.Label(
            btn_frame, text="\u2715", font=("Arial", 10),
            fg=self.COLORS["dim"], bg=self.COLORS["titlebar_bg"],
            width=3, cursor="hand2",
        )
        self.close_btn.pack(side=tk.RIGHT, padx=(0, 0))
        self.close_btn.bind("<Button-1>", lambda e: self.root.destroy())
        self.close_btn.bind("<Enter>", lambda e: self.close_btn.configure(bg="#c42b1c", fg="white"))
        self.close_btn.bind("<Leave>", lambda e: self.close_btn.configure(bg=self.COLORS["titlebar_bg"], fg=self.COLORS["dim"]))

        # Maximize button
        self.max_btn = tk.Label(
            btn_frame, text="\u25a1", font=("Arial", 10),
            fg=self.COLORS["dim"], bg=self.COLORS["titlebar_bg"],
            width=3, cursor="hand2",
        )
        self.max_btn.pack(side=tk.RIGHT)
        self.max_btn.bind("<Button-1>", self._toggle_maximize)
        self.max_btn.bind("<Enter>", lambda e: self.max_btn.configure(fg="white"))
        self.max_btn.bind("<Leave>", lambda e: self.max_btn.configure(fg=self.COLORS["dim"]))

        # Minimize button
        self.min_btn = tk.Label(
            btn_frame, text="\u2013", font=("Arial", 10),
            fg=self.COLORS["dim"], bg=self.COLORS["titlebar_bg"],
            width=3, cursor="hand2",
        )
        self.min_btn.pack(side=tk.RIGHT)
        self.min_btn.bind("<Button-1>", self._minimize)
        self.min_btn.bind("<Enter>", lambda e: self.min_btn.configure(fg="white"))
        self.min_btn.bind("<Leave>", lambda e: self.min_btn.configure(fg=self.COLORS["dim"]))

        # Left side buttons
        left_btn_frame = tk.Frame(self.titlebar, bg=self.COLORS["titlebar_bg"])
        left_btn_frame.pack(side=tk.LEFT)

        # Refresh button
        self.refresh_btn = tk.Label(
            left_btn_frame, text="\U0001F504", font=("Arial", 12),
            fg=self.COLORS["blue"], bg=self.COLORS["titlebar_bg"], cursor="hand2",
        )
        self.refresh_btn.pack(side=tk.LEFT, padx=(8, 4))
        self.refresh_btn.bind("<Button-1>", self._manual_refresh)
        self.refresh_btn.bind("<Enter>", lambda e: self.refresh_btn.configure(fg="white"))
        self.refresh_btn.bind("<Leave>", lambda e: self.refresh_btn.configure(fg=self.COLORS["blue"]))

        # Pin button
        self.pin_btn = tk.Label(
            left_btn_frame, text="\U0001F4CC", font=("Arial", 12),
            fg=self.COLORS["gold"], bg=self.COLORS["titlebar_bg"], cursor="hand2",
        )
        self.pin_btn.pack(side=tk.LEFT, padx=4)
        self.pin_btn.bind("<Button-1>", self._toggle_topmost)
        self.pin_btn.bind("<Enter>", lambda e: self.pin_btn.configure(fg="white"))
        self.pin_btn.bind("<Leave>", lambda e: self.pin_btn.configure(fg=self.COLORS["gold"]))

        # Title text
        self.title_label = tk.Label(
            left_btn_frame, text="Gold / 黄金",
            font=("Arial", 10, "bold"),
            fg=self.COLORS["gold"], bg=self.COLORS["titlebar_bg"],
        )
        self.title_label.pack(side=tk.LEFT, padx=4)

        # === Content Area ===
        content = tk.Frame(self.root, bg=self.COLORS["card"])
        content.pack(fill=tk.BOTH, expand=True, padx=4, pady=(0, 4))

        # Price Card
        card = tk.Frame(content, bg="#252540", highlightthickness=1,
                        highlightbackground=self.COLORS["border"])
        card.pack(fill=tk.X, padx=8, pady=(8, 6))

        # Price row
        price_frame = tk.Frame(card, bg="#252540")
        price_frame.pack(fill=tk.X, padx=12, pady=(10, 4))

        self.price_label = tk.Label(
            price_frame, text="Loading...",
            font=("Arial", 28, "bold"),
            fg=self.COLORS["text"], bg="#252540",
        )
        self.price_label.pack(side=tk.LEFT)

        tk.Label(
            price_frame, text="/克",
            font=("Arial", 13), fg=self.COLORS["dim"],
            bg="#252540",
        ).pack(side=tk.LEFT, padx=(2, 0), pady=(0, 5))

        hl_frame = tk.Frame(price_frame, bg="#252540")
        hl_frame.pack(side=tk.RIGHT)

        self.high_label = tk.Label(
            hl_frame, text="H: ---", font=("Arial", 9),
            fg=self.COLORS["green"], bg="#252540"
        )
        self.high_label.pack(anchor="e")

        self.low_label = tk.Label(
            hl_frame, text="L: ---", font=("Arial", 9),
            fg=self.COLORS["red"], bg="#252540"
        )
        self.low_label.pack(anchor="e")

        # Change row
        change_frame = tk.Frame(card, bg="#252540")
        change_frame.pack(fill=tk.X, padx=12, pady=(0, 8))

        self.change_label = tk.Label(
            change_frame, text="", font=("Arial", 11),
            fg=self.COLORS["green"], bg="#252540"
        )
        self.change_label.pack(side=tk.LEFT)

        self.pct_label = tk.Label(
            change_frame, text="", font=("Arial", 11),
            fg=self.COLORS["green"], bg="#252540"
        )
        self.pct_label.pack(side=tk.LEFT, padx=(10, 0))

        # USD info
        self.usd_label = tk.Label(
            card, text="", font=("Arial", 9),
            fg=self.COLORS["dim"], bg="#252540"
        )
        self.usd_label.pack(padx=12, pady=(0, 6), anchor="w")

        # Chart
        chart_frame = tk.Frame(content, bg="#252540", highlightthickness=1,
                               highlightbackground=self.COLORS["border"])
        chart_frame.pack(fill=tk.BOTH, expand=True, padx=8, pady=(0, 6))

        self.chart = tk.Canvas(chart_frame, bg="#252540", highlightthickness=0)
        self.chart.pack(fill=tk.BOTH, expand=True, padx=4, pady=4)

        # Status bar
        status_bar = tk.Frame(content, bg=self.COLORS["status_bg"], height=22)
        status_bar.pack(fill=tk.X, padx=8, pady=(0, 4))
        status_bar.pack_propagate(False)

        self.status_dot = tk.Canvas(status_bar, width=8, height=8,
                                    bg=self.COLORS["status_bg"], highlightthickness=0)
        self.status_dot.pack(side=tk.LEFT, padx=(8, 4), pady=5)
        self._set_dot(self.COLORS["dim"])

        self.status_label = tk.Label(
            status_bar, text="Initializing...", font=("Arial", 8),
            fg=self.COLORS["dim"], bg=self.COLORS["status_bg"]
        )
        self.status_label.pack(side=tk.LEFT, pady=3)

        self.time_label = tk.Label(
            status_bar, text="", font=("Arial", 8),
            fg=self.COLORS["dim"], bg=self.COLORS["status_bg"]
        )
        self.time_label.pack(side=tk.RIGHT, padx=8, pady=3)

        # Initially hide titlebar
        self.titlebar_height = 30
        self.titlebar_visible = True
        self.root.after(2000, self._initial_hide_titlebar)

        # Start periodic mouse check for titlebar auto-hide
        self._check_mouse_position()

    def _initial_hide_titlebar(self):
        """Hide titlebar after startup"""
        self._hide_titlebar()

    def _check_mouse_position(self):
        """Periodically check mouse position to show/hide titlebar"""
        try:
            # Get mouse position relative to window
            x = self.root.winfo_pointerx() - self.root.winfo_rootx()
            y = self.root.winfo_pointery() - self.root.winfo_rooty()

            # Check if mouse is within window bounds
            w = self.root.winfo_width()
            h = self.root.winfo_height()

            if 0 <= x <= w and 0 <= y <= h:
                # Mouse is inside window
                # Hot zone: top 45px (titlebar 30px + extra margin)
                hot_zone = 45

                if y <= hot_zone:
                    # Mouse is in hot zone - show titlebar
                    if not self.titlebar_visible:
                        self._show_titlebar()
                else:
                    # Mouse is outside hot zone - hide titlebar
                    if self.titlebar_visible:
                        self._hide_titlebar()
            else:
                # Mouse is outside window - hide titlebar
                if self.titlebar_visible:
                    self._hide_titlebar()
        except Exception:
            pass

        # Check every 80ms
        self.root.after(80, self._check_mouse_position)

    def _show_titlebar(self, event=None):
        """Show titlebar"""
        self.titlebar_visible = True
        self.titlebar.pack(fill=tk.X, before=self.root.winfo_children()[1])
        self.root.geometry(f"{self.win_w}x{self.win_h}")

    def _hide_titlebar(self):
        """Hide titlebar"""
        self.titlebar_visible = False
        self.titlebar.pack_forget()

    def _minimize(self, event=None):
        """Minimize window"""
        self.root.overrideredirect(False)
        self.root.iconify()
        self.root.after(100, self._restore_override)

    def _restore_override(self):
        """Restore overrideredirect after minimize"""
        if self.root.state() == "iconic":
            self.root.after(100, self._restore_override)
        else:
            self.root.overrideredirect(True)
            self._apply_initial_topmost()

    def _toggle_maximize(self, event=None):
        """Toggle maximize/restore"""
        if self.is_maximized:
            # Restore
            self.is_maximized = False
            sw = self.root.winfo_screenwidth()
            sh = self.root.winfo_screenheight()
            self.root.geometry(f"{self.win_w}x{self.win_h}+{sw - self.win_w - 30}+{sh - self.win_h - 80}")
            self.max_btn.configure(text="\u25a1")
        else:
            # Maximize
            self.is_maximized = True
            sw = self.root.winfo_screenwidth()
            sh = self.root.winfo_screenheight()
            self.root.geometry(f"{sw}x{sh}+0+0")
            self.max_btn.configure(text="\u29c9")

    def _toggle_topmost(self, event=None):
        self.is_topmost = not self.is_topmost
        self.root.attributes("-topmost", self.is_topmost)

        self.pin_btn.configure(
            text="\U0001F4CC" if self.is_topmost else "\U0001F4CE",
            fg=self.COLORS["gold"] if self.is_topmost else self.COLORS["dim"]
        )

    def _apply_initial_topmost(self):
        self.root.attributes("-topmost", True)

    def _manual_refresh(self, event=None):
        self.refresh_btn.configure(fg=self.COLORS["green"])
        self.root.after(300, lambda: self.refresh_btn.configure(fg=self.COLORS["blue"]))
        self._fetch_price()

    def _set_dot(self, color):
        self.status_dot.delete("all")
        self.status_dot.create_oval(1, 1, 7, 7, fill=color, outline="")

    def _make_draggable(self):
        def start(e):
            # Only start drag from titlebar
            widget = e.widget
            if widget == self.titlebar or widget == self.title_label:
                self.is_dragging = True
                self._x = e.x_root - self.root.winfo_x()
                self._y = e.y_root - self.root.winfo_y()

        def drag(e):
            if self.is_dragging:
                x = e.x_root - self._x
                y = e.y_root - self._y
                self.root.geometry(f"+{x}+{y}")

        def stop(e):
            self.is_dragging = False

        self.titlebar.bind("<Button-1>", start)
        self.titlebar.bind("<B1-Motion>", drag)
        self.titlebar.bind("<ButtonRelease-1>", stop)
        self.title_label.bind("<Button-1>", start)
        self.title_label.bind("<B1-Motion>", drag)
        self.title_label.bind("<ButtonRelease-1>", stop)

    def _fetch_price(self):
        self.status_label.configure(text="Fetching...", fg=self.COLORS["blue"])
        self._set_dot(self.COLORS["blue"])

        def worker():
            result = self._fetch_gold_price()
            self.root.after(0, self._on_price, result)

        threading.Thread(target=worker, daemon=True).start()

    def _fetch_gold_price(self):
        try:
            url = "https://api.jijinhao.com/quoteCenter/realTime.htm?codes=JO_92233"
            req = urllib.request.Request(url, headers={
                "Referer": "https://quote.cngold.org/",
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            })
            with urllib.request.urlopen(req, timeout=15) as resp:
                raw = resp.read().decode("utf-8")

            start = raw.index("{")
            end = raw.rindex("}") + 1
            data = json.loads(raw[start:end])

            if "JO_92233" not in data:
                return None

            quote = data["JO_92233"]
            price_usd = float(quote.get("q63", 0))
            change_usd = float(quote.get("q70", 0))
            change_pct = float(quote.get("q80", 0))

            if price_usd <= 0:
                return None

            return {"price_usd": price_usd, "change_usd": change_usd, "change_pct": change_pct}
        except Exception as e:
            print(f"Gold API error: {e}")
            return None

    def _fetch_exchange_rate(self):
        try:
            url = "https://api.frankfurter.dev/v1/latest?from=USD&to=CNY"
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return float(data["rates"]["CNY"])
        except Exception:
            return 7.25

    def _on_price(self, result):
        now = datetime.now()
        ts = now.strftime("%H:%M:%S")

        if result is not None:
            price_usd = result["price_usd"]
            change_usd = result["change_usd"]
            change_pct = result["change_pct"]

            rate = self._fetch_exchange_rate()
            self.exchange_rate = rate

            price_cny = price_usd * rate / 31.1035
            change_cny = change_usd * rate / 31.1035

            self.price_cny = price_cny
            self.price_usd = price_usd

            if self.day_open is None:
                self.day_open = price_cny
            if self.day_high is None or price_cny > self.day_high:
                self.day_high = price_cny
            if self.day_low is None or price_cny < self.day_low:
                self.day_low = price_cny

            self.history.append((now, price_cny))
            if len(self.history) > 720:
                self.history = self.history[-720:]

            self.price_label.configure(text=f"¥{price_cny:.2f}", fg=self.COLORS["text"])
            self.high_label.configure(text=f"H: ¥{self.day_high:.2f}")
            self.low_label.configure(text=f"L: ¥{self.day_low:.2f}")
            self.usd_label.configure(text=f"USD ${price_usd:.2f}/oz | Rate: {rate:.4f}")

            if change_cny >= 0:
                color = self.COLORS["red"]
                self.change_label.configure(text=f"\u25b2 +¥{change_cny:.2f}", fg=color)
                self.pct_label.configure(text=f"+{change_pct:.2f}%", fg=color)
            else:
                color = self.COLORS["green"]
                self.change_label.configure(text=f"\u25bc -¥{abs(change_cny):.2f}", fg=color)
                self.pct_label.configure(text=f"{change_pct:.2f}%", fg=color)

            self.status_label.configure(text="Live", fg=self.COLORS["green"])
            self._set_dot(self.COLORS["green"])
            self.time_label.configure(text=f"Updated: {ts}")

            self.price_label.configure(fg=self.COLORS["blue"])
            self.root.after(200, lambda: self.price_label.configure(fg=self.COLORS["text"]))

            self._draw_chart()
        else:
            self.status_label.configure(text="Offline", fg=self.COLORS["red"])
            self._set_dot(self.COLORS["red"])
            self.time_label.configure(text=f"Last: {ts}")

        self.root.after(60000, self._fetch_price)

    def _draw_chart(self):
        c = self.chart
        c.delete("all")
        w = c.winfo_width()
        h = c.winfo_height()

        if len(self.history) < 2 or w < 50 or h < 30:
            c.create_text(w // 2, h // 2, text="Collecting data...",
                          fill=self.COLORS["dim"], font=("Arial", 10))
            return

        prices = [p for _, p in self.history]
        min_p, max_p = min(prices), max(prices)
        rng = max(max_p - min_p, 0.01)

        px, py = 5, 10
        cw, ch = w - px * 2 - 45, h - py * 2 - 15

        for i in range(5):
            y = py + (i / 4) * ch
            c.create_line(px, y, px + cw, y, fill="#3a3a5a", dash=(3, 5))
            val = max_p - (i / 4) * rng
            c.create_text(px + cw + 5, y, text=f"¥{val:.0f}",
                          fill=self.COLORS["dim"], font=("Arial", 7), anchor="w")

        current = prices[-1]
        if self.day_open and current > self.day_open:
            line_color, fill_color = self.COLORS["red"], "#3a1515"
        elif self.day_open and current < self.day_open:
            line_color, fill_color = self.COLORS["green"], "#153a15"
        else:
            line_color, fill_color = self.COLORS["blue"], "#15153a"

        points = []
        for i, p in enumerate(prices):
            x = px + (i / max(len(prices) - 1, 1)) * cw
            y = py + ch - ((p - min_p) / rng) * ch
            points.append((x, y))

        if len(points) >= 2:
            coords = []
            for x, y in points:
                coords.extend([x, y])
            coords.extend([points[-1][0], py + ch, points[0][0], py + ch])
            c.create_polygon(coords, fill=fill_color, outline="", smooth=True)

            line_coords = []
            for x, y in points:
                line_coords.extend([x, y])
            c.create_line(line_coords, fill=line_color, width=2, smooth=True)

        lx, ly = points[-1]
        c.create_oval(lx - 5, ly - 5, lx + 5, ly + 5,
                      fill="white", outline=line_color, width=2)

        times = [t for t, _ in self.history]
        n = min(5, len(times))
        for i in range(n):
            idx = int(i * (len(times) - 1) / max(n - 1, 1))
            x = px + (idx / max(len(times) - 1, 1)) * cw
            c.create_text(x, h - 5, text=times[idx].strftime("%H:%M"),
                          fill=self.COLORS["dim"], font=("Arial", 7))

    def run(self):
        self.root.mainloop()


if __name__ == "__main__":
    app = GoldPriceWidget()
    app.run()
