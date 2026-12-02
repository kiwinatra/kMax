
// @ts-nocheck
import { Packet, PacketWriter, PacketReader } from '../packet';

export class ApplicationLoginMessage extends Packet {
  static packetArrayID = 2;
  static packetName = 'ApplicationLoginMessage';
  static packetCode = 10010;


  encode(writer: PacketWriter): void {
    // client side packet
  }

  decode(reader: PacketReader): void {
    reader.ReadBoolean(); // v26 update - boolean first // is banned
    reader.ReadBoolean(); // loginStatus
    reader.ReadInt(); // client id
    
  }
}