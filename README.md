# nomad studio 🚐✌️

```
              ---------------------------------------------------
            [  [      ] [      ] [      ] [      ] [      ]  [     ]\
           [   [      ] [      ] [      ] [      ] [      ]  [      ] \
          [    ---------------------------------------------------    ]
          [                                                           ]
          [          000000                                   [   ]   ]
          [        00  11  00          o   o                  [   ]   ]
          [       0    11    0        ooo ooo                 [   ]   ]
          [       0    11    0         o 8 o         o        [  ;]   ]
          [       0   -11\   0          ooo         ooo       [   ]   ]
          [       0 -'  11 \ 0           1           o        [   ] [[]
          [        00  11  00            1           1        [   ]   ]
          [          000000              1           1        [   ]   ]
          [-----------------------------------------------------------[]
           [     ------                              ------         ]
            ----[ 0000 ]----------------------------[ 0000 ]---------
                 00  00                              00  00
                  0000                                0000
  -   -   -   -   -   -   -   -   -   -   -   -   -   -   -   -   -   -
```

hey! this is my little road trip app. it plans the drive, finds places to crash for the night, and helps me turn my 2013 civic into a tiny rolling bedroom. it's free and it lives right in your browser.

### 👉 [hop in: nomadstudio-app.github.io](https://nomadstudio-app.github.io)

---

## what's in the van

- **trip planner**: double-click the map to drop a stop. it routes you, counts the miles and tells you how long you'll be driving. it can also show BLM and national forest land, so you can scope out spots to camp
- **trips**: all your saved trips in one spot
- **trails**: an alltrails-style finder for hikes and bike rides near you or your trip. elevation profiles, weather, photos, save and check off trails, add a trailhead to your trip. all free: trail data from openstreetmap, elevation and weather from open-meteo, photos from wikimedia commons
- **camping**: rate campsites and find free places to sleep
- **field kit**: safety check-ins, water and food, weather, road closures
- **budget**: roughly what gas is gonna cost you
- **car studio**: a 3D civic you can spin around while you design the plywood bed, storage bays and trunk shelves. it even prices out the wood
- **settings**: your account, map stuff, backups

quick keys: `⌘K` finds anything, `⌥1`–`⌥8` jumps between apps, `Esc` takes you home.

## accounts (free, no catch)

send a friend the link and they can make an account with an email, a password and (optional) a phone number. they get a 6-digit code by email to confirm it's really them, then a welcome email you write yourself. after that they can sign in with their email or their phone number. their trips follow them to any computer. don't want an account? hit "continue without an account" and everything stays on that computer.

the sign-in stuff runs on [supabase](https://supabase.com)'s free plan. everybody's data is locked to their own account.

**the user list (excel):** sign in as the admin (brandonfrinzi@gmail.com), go to **settings → people using nomad studio**, and hit **download users.xlsx**. it's not stored in this repo, because this repo is public and nobody needs their email floating around on github.

## welcome email ✉️

signed in as the admin, go to **settings → welcome email**. change the subject, heading, message, button, tips list and sign-off, flip it on or off, and hit **send me a test** to see it in your inbox. `{name}` gets swapped for each person's name.

## shared photos 📸

signed in as the admin, go to **settings → shared photos**, pick a photo, add a caption, and choose where it goes: the home screen photo, the home screen gallery, or the landing page. everyone sees it the next time they open the site. big photos get shrunk automatically so the free storage lasts.

## running your own copy

1. make a free supabase project
2. paste [`supabase-setup.sql`](supabase-setup.sql) into its SQL editor and run it (swap in your own admin email first), then run [`supabase-images.sql`](supabase-images.sql) for shared photos
3. run [`supabase-email-phone.sql`](supabase-email-phone.sql), set up custom SMTP (a gmail app password works) in **authentication → emails**, put `{{ .Token }}` in the confirm sign up template, turn on **confirm email**, and deploy [`supabase/functions/welcome-email`](supabase/functions/welcome-email/index.ts) with `GMAIL_USER` and `GMAIL_APP_PASSWORD` secrets
4. drop your project URL and publishable key into [`assets/cloud.js`](assets/cloud.js)

the site is three pages: the landing page (`index.html`), sign in (`signin.html`) and the app itself (`app/`). maps, routes, fonts, the 3D car and accounts load from the internet, so you'll need wifi.

## the fine print ✌️

- the car studio's interior measurements are **guesses** until you check them with a tape measure. measure twice, cut once
- a green blob on the map means public land. it doesn't mean you're allowed to camp there, so check the local rules
- free supabase projects nap after about a week with nobody using them. if the site can't sign anyone in, log into supabase and hit **restore**

peace, love and good roads 🌼
