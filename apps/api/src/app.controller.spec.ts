import { AppController } from "./app.controller";
import { AppService } from "./app.service";

describe("AppController", () => {
  it("returns a healthy status", () => {
    const controller = new AppController(new AppService());

    expect(controller.health()).toEqual({ status: "ok" });
  });
});
