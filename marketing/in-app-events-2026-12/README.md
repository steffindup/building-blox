# App Store In-App Events, December 2026

Two events, set up in App Store Connect on 15 Dec 2026 (approved by Steff), saved as drafts:

| Event | Badge | Dates (Bermuda) | Name / short / long |
|---|---|---|---|
| Winter Wonderland (ref "Winter Wonderland 2026") | Special Event | 17 Dec 2026 to 6 Jan 2027, published from 16 Dec | Winter Wonderland / Snowy islands and a Christmas hat for your pup / Bloppitopia is covered in snow! Every friend wears a Christmas hat. Build anything to earn one for your otter pup. |
| Bibi's Weekly Bloppit (ref "Bibi's Weekly Bloppit Dec-Jan") | Challenge | 21 Dec 2026 to 20 Jan 2027, published from 16 Dec | Bibi's Weekly Bloppit / A new brick puzzle every Monday, the same for all / One new puzzle each week, the same for every player. Build it brick by brick, and save the special piece for last. |

Both: high priority, purpose "Attract new users", no in-app purchase.

Pictures (no text in them; Apple prints the name over the bottom): the Winter ones are snowy Bloppitopia from the game
(`?winter=1`, labels and buttons hidden, Moonstone only in its mist); the Weekly ones are Bibi's 3D model in his
Christmas hat (`window.bloppitCharShot('bibi','full',1100,{model:true})`) with the pictures of the 21 Dec, 28 Dec,
4 Jan and 11 Jan Weeklies (from `public/weekly/*.json`), put together by `compose.py`.

Apple needs a deep link for each event. The app had none, so `bloppit://weekly` and `bloppit://bloppitopia` were added
(1.1.19). Submit the events once 1.1.19 is live. An event lasts at most 31 days: renew the Weekly one in January with
the next four pictures.
