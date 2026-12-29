# Changing Skies

Why can the same temperature on the ground give you shallow clouds one day and a towering cloud the next? Explore six animated temperature profiles over land and sea.

Choose **Cold air aloft**, drag back to the start and launch a parcel. Repeat at the end. The ground thermometer and humidity are unchanged. Look at 10,000 ft to see why the parcel now climbs much higher. Try **Clear night** to find an inversion, or change the three layers yourself.

The profiles are prescribed examples. The timeline interpolates their temperature changes without modelling the full heat and moisture budget. The parcel calculation adapts [Updraft](https://github.com/awestuk/updraft) and stops at the first loss of positive temperature difference. It omits momentum, mixing, ice processes and water loading. The graph shows the first 15,000 ft, and numerical ascent can continue to 40,000 ft.

Read the Met Office guides to [air masses](https://weather.metoffice.gov.uk/learn-about/weather/atmosphere) and [temperature inversions](https://weather.metoffice.gov.uk/learn-about/weather/types-of-weather/temperature/temperature-inversion).

## Open the lesson

Download [index.html](index.html) and open it in a modern browser. The simulation works offline. These synthetic examples are for learning only. Never use them for flight planning.

![Weather School interactive lesson](docs/preview.jpg)

## Development

Use Node.js 20 or later. Run `npm test` to rebuild the self-contained page and test the model. No package installation is required. Edit the files in `src/` and commit the rebuilt `index.html`.

The valley and cloud artwork are from [Cloud Lab](https://github.com/awestuk/cloud-lab) and [Updraft](https://github.com/awestuk/updraft). The bundled Inter font is distributed under the [SIL Open Font License](assets/inter/LICENSE).
