-- Starting prices. "note" is only ever shown at Craig's desk.
INSERT INTO services (sort,name,blurb,kind,price_cents,minutes,max_qty,active,note) VALUES
(1,'Six LED downlights','Old fittings out, six dimmable tri-colour downlights in, on a new dimmer.','fixed',68000,180,4,1,'Check this price before launch.'),
(2,'Four double power points','Four new double power points run from circuits you already have.','fixed',69000,180,3,1,'Check this price before launch.'),
(3,'Ceiling fan, supplied and fitted','Quiet DC fan with a dimmable light and remote, where there is a light now. Timber brace in the roof included.','fixed',48500,120,5,1,'Check this price before launch.'),
(4,'Ceiling fan, you supply it','Your fan, fitted where there is a light now, with a remote and a timber brace.','fixed',29500,90,5,1,'Check this price before launch.'),
(5,'Dimmers and sensor lights','Three dimmers and two motion sensors, supplied and fitted.','fixed',54000,150,2,1,'Check this price before launch.'),
(6,'Outdoor lighting','Two sensor floodlights and two wall lights, wired and weatherproofed.','fixed',78000,240,2,1,'Check this price before launch.'),
(7,'Electrical safety check','A whole-house check with a written report you can keep.','fixed',22000,120,1,1,'Check this price before launch.'),
(8,'Power to the shed','Underground feed, sub-board, two weatherproof points and two lights. Priced for a 30 metre run.','from',158000,480,1,1,'Check this price before launch.'),
(9,'Switchboard upgrade','Old fuses out, safety switches on every circuit.','quote',0,480,1,1,'Quote only until you settle a price.'),
(10,'EV charger','A dedicated circuit and a wall charger for the car.','quote',0,300,1,1,'No price yet.'),
(11,'Smoke alarms','Hard-wired alarms that all sound together.','quote',0,120,1,1,'Set a price and this can be booked online.'),
(12,'Fault finding','Something tripping, flickering or dead. Tell me what it is doing.','quote',0,120,1,1,'Needs your call-out fee.'),
(13,'Data points','Four network points, cabled and tested.','fixed',62000,180,2,0,'OFF: data cabling needs an ACMA cabler registration. Turn on once you hold one.'),
(14,'TV antenna','New digital antenna and two points.','fixed',53000,180,1,0,'OFF until you decide to offer it.');
INSERT INTO zones (sort,name,areas,fee_cents) VALUES
(1,'Belconnen and Gungahlin','Latham, Kippax, Belconnen, Gungahlin and everything around them',0),
(2,'Inner north, city and Woden','Dickson, Braddon, City, inner south, Woden, Molonglo',2500),
(3,'Tuggeranong','Kambah, Wanniassa, Calwell, Lanyon and nearby',5000);
INSERT INTO blocks VALUES ('2026-12-25','Christmas Day'),('2026-12-28','Boxing Day holiday'),('2027-01-01','New Year''s Day'),('2027-01-26','Australia Day');
