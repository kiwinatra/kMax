
// @ts-nocheck
import { Packet, PacketWriter, PacketReader } from '../packet';

export class ServerAviableMessage extends Packet {
  static packetArrayID = 3;
  static packetName = 'ServerAviableMessage';
  static packetCode = 20000;


  encode(writer: PacketWriter): void {
    writer.WriteInt(0);
    writer.WriteString("");
    writer.WriteInt(0);
  }

  decode(reader: PacketReader): void {
    
    
  }
}