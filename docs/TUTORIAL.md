# Tutorial: your first logged session

In about ten minutes you will run Cruxbook, log two sessions on one boulder and watch the app work out how you sent it. You need Docker, or Node 22 with PostgreSQL 16 (see the [README quick start](../README.md#quick-start)).

## 1. Start the app

```bash
docker compose up --build
```

Open <http://localhost:8080>. You can sign in as `demo@cruxbook.app` / `cruxbook-demo` to look around a lived-in logbook. For this tutorial, start clean: choose **Create an account**.

## 2. Add the place you climb

New accounts land on **Places**. Add your gym:

1. Name: `Granite Hall`, Area: your town, Kind: **Indoor gym**.
2. Choose **Add place**.

Every session happens at a place, and every climb lives at one.

## 3. Log yesterday's session

1. Choose **+ Log session**.
2. Set the date to yesterday and pick an energy level. Choose **Start logging**.
3. In **Log a climb**, the gym has no climbs yet, so the form opens on **New climb**. Name it `Orange overhang`, keep **Boulder**, and pick grade **V4**. (Prefer Font? Switch the scale and the grade converts to 6B.)
4. Set **Tries this session** to 3, choose **Not yet**, then **Add tick**.

The tick shows an **Attempt** badge, and the climb is now one of your **projects**.

## 4. Send it today

1. **+ Log session** again, keep today's date, **Start logging**.
2. Under **Existing**, pick `Orange overhang`. Leave tries at 1 and **Sent** selected. Choose **Add tick**.

The badge says **Send**: a boulder sent after earlier tries is a redpoint.

## 5. Read the climb's story

Choose the climb's name. The summary reads _"Sent on … after 4 tries over 2 sessions"_, and **History** shows both visits.

## 6. Change history and watch it replay

Suppose yesterday's attempts were on a different problem. Open yesterday's session from the history, choose **Edit** on the tick, then **Remove**. Go back to **Climbs**: `Orange overhang` now shows **Flash**. Its only remaining tick is a first-go send, and Cruxbook replays the whole history whenever any part of it changes.

## 7. Look at the big picture

- **Dashboard**: your weekly streak (1 week), this week's tries and sends, and your best sends.
- **Pyramid**: the V4 send sits under a V5 target. The advice tells you how many V4s, V3s and V2s would make a solid base for projecting V5.

## Next steps

- Read [how the styles are worked out](ARCHITECTURE.md#the-domain-rules).
- Change your preferred grade scales in **Settings**.
- Browse the [API reference](API.md) if you want to script your logbook.
