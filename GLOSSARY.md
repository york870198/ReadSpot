# ReadSpot

ReadSpot helps Taipei readers choose a place to read or study before leaving home by pairing venue occupancy with nearby transit and YouBike return availability.

## Language

### Venues & Occupancy

**Reading Spot**:
A physical location in Taipei suitable for reading or studying, sourced either from municipal library records or community-contributed listings.
_Avoid_: Location, Place, Venue, Point, POI

**Seat Availability**:
The current occupancy state of a **Reading Spot**, expressed either as an official remaining seat count or derived from recent **Crowd Reports**.
_Avoid_: Capacity, Status, Vacancy

**Data Freshness**:
The last-updated timestamp attached to a **Reading Spot**'s **Seat Availability** or a **Nearby Bike Station**'s **Return Dock** count, allowing the user to judge reliability themselves.
_Avoid_: Sync Time, Cache TTL

**Closing Warning**:
A notice shown on a **Reading Spot** when its closing time falls before or close to the end of the user's intended study duration, without hiding the spot from results.
_Avoid_: Closed Error, Unavailable Flag

**Crowd Report**:
A user-submitted observation of current crowdedness and optional short notes for any **Reading Spot**, supplementing either official **Seat Availability** or community listings.
_Avoid_: Review, Comment, Check-in, Feedback

### Transit & Filtering

**Trip Filter**:
The user's pre-departure criteria—such as starting area, intended study duration, transit preference, and venue type—used to narrow down **Reading Spots**.
_Avoid_: Search Form, Query, Settings

**Nearby Bike Station**:
A YouBike 2.0 station within walking distance of a **Reading Spot**, displayed individually so the user can judge bicycle return feasibility themselves.
_Avoid_: Transit Hub, Station Node

**Return Dock**:
An empty dock at a **Nearby Bike Station** available for returning a YouBike upon arrival at a **Reading Spot**.
_Avoid_: Parking Slot, Bike Stand, Available Bikes

**Nearest MRT Station**:
The closest Taipei Metro station to a **Reading Spot**, paired with estimated walking time.
_Avoid_: Subway Stop, Transit Exit
