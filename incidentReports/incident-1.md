# Incident: 2026-12-04 11-39-50

## Summary

Between the hour of 11:39:50 and 11:53:50 on 12-04-2026, 34 pizza orders failed. The event was triggered by a scheduled, vendor-initiated chaos injection requested on 12-03-2026. The chaos injection was requested to test the existing Grafana alert system.

This injected failure caused otherwise valid pizza orders to return HTTP 500 errors with the message "Failed to fulfill order at factory".
The event was detected by Grafana Alerts.
The team started working on the event by investigating the firing alerts which revealed that authorized POST requests to /api/order were failing during factory order fulfillment.
The logs revealed a vendor-provided recovery link, which stopped the factory-side chaos event.

No Additional Customer impact was reported.

## Detection

This incident was detected when the "500 Spikes" and "Failed Pizzas" Alerts were triggered and Forester Chapman was emailed at 11:41.

Smaller alert testing times will be set up by Forester so that the emails are sent sooner.

## Impact

For 14 minutes between 11:39:50 AM and 11:53:50 AM on 12-04-2026, simulated customers experienced failures when attempting to place pizza orders..

34 pizza orders failed during this incident and at one point the creation failure rate reached approximately 49.75%.

No support tickets were submitted.

## Timeline

> [!NOTE]
> Detail the incident timeline. We recommend using UTC to standardize for timezones.
> Include any notable lead-up events, any starts of activity, the first known impact, and escalations. Note any decisions or changed made, and when the incident ended, along with any post-impact events of note.


All times are UTC.

- 12-03-2026 - Chaos testing was initiated through the JWT Pizza Factory vendor account.
- 12-04-2026_11:39_ - First known HTTP 500 error logged for a POST request to /api/order.
- _11:39_ - Grafana's "500 Spikes" alert entered its pending state. 
- _11:40_ -  Grafana's "500 Spikes" alert entered its alerting state.
    - Grafana's "Failed Pizzas" alert entered its pending state.
    - Email about Alert "500 Spikes" was sent to Forester
- _11:41_ - Grafana's "Failed Pizzas" alert entered its alerting state. 
- _11:42_ -  Email about Alert "Failed Pizzas" was sent to Forester
- _11:45_ - Forester began investigating alerts
- _11:53_ - The vendor-provided followLinkToEndChaos recovery link was used to stop the factory-side chaos event.
    - Last known HTTP 500 error logged for a POST request to /api/order after a total of 34 failed orders.
- _11:59_ - Grafana's "500 Spikes" alert entered its Normal state.
    - Grafana's "Failed Pizzas" alert entered its Normal state.
- _12:01_ - Email about Alert "500 Spikes" resolving was sent to Forester
- _12:02_ - Email about Alert "Failed Pizzas" resolving was sent to Forester

## Response

After receiving an email at 11:40, Forester came online at 11:45 in Grafana, after needing to spend some time looking for a place to sit.

The responder identified the followLinkToEndChaos URL included in the factory error response and used the vendor-provided recovery link to end the chaos event.

## Root cause

The root cause was an intentionally injected failure in the JWT Pizza Factory's order fulfillment service.

## Resolution

The incident was resolved by using the vendor-provided recovery link included in the HTTP 500 error response.

## Prevention

Because this incident was caused by intentional vendor-initiated chaos injection, no fix is neccesary.

## Action items

N/A
